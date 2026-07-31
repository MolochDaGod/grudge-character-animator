"""
Rig a static pirate mesh onto Ra Calvin Mixamo armature via **weight transfer**.

Best practice (when Bone Heat fails on dense/scanned meshes):
  1. Import Mixamo template (racalvin) — keep armature + skinned mesh as weight SOURCE
  2. Import target static mesh
  3. Match scale / ground both to same height
  4. Data-Transfer vertex groups from source mesh → target (POLYINTERP_NEAREST)
  5. Parent target to armature with ARMATURE_NAME (uses transferred groups)
  6. Remove source mesh; export skinned GLB

Clips stay in motion/*.fbx — runtime rebinds Mixamo tracks to mixamorig bones.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import bpy
import mathutils


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--template", required=True)
    p.add_argument("--mesh", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--height", type=float, default=2.0)
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.actions,
    ):
        for b in list(coll):
            coll.remove(b)


def import_glb(path: Path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def find_armature(objects):
    for o in objects:
        if o.type == "ARMATURE":
            return o
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            return o
    return None


def mesh_objects(objects):
    return [o for o in objects if o.type == "MESH"]


def world_bounds(objs):
    min_c = mathutils.Vector((1e9, 1e9, 1e9))
    max_c = mathutils.Vector((-1e9, -1e9, -1e9))
    any_m = False
    for o in objs:
        if o.type != "MESH":
            continue
        for corner in o.bound_box:
            w = o.matrix_world @ mathutils.Vector(corner)
            min_c = mathutils.Vector((min(min_c.x, w.x), min(min_c.y, w.y), min(min_c.z, w.z)))
            max_c = mathutils.Vector((max(max_c.x, w.x), max(max_c.y, w.y), max(max_c.z, w.z)))
            any_m = True
    return any_m, min_c, max_c


def fit_height(objs, target_h: float):
    ok, mn, mx = world_bounds(objs)
    if not ok:
        return
    height = max(mx.z - mn.z, 0.01)
    s = target_h / height
    # Scale from world origin of first object
    for o in objs:
        o.scale *= s
    bpy.context.view_layer.update()
    for o in objs:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.select_set(False)
    # Ground feet to Z=0
    ok, mn, mx = world_bounds(objs)
    if ok:
        dz = -mn.z
        for o in objs:
            o.location.z += dz
    bpy.context.view_layer.update()


def ensure_single_user_mesh(o):
    if o.data.users > 1:
        o.data = o.data.copy()


def main():
    args = parse_args()
    template = Path(args.template).resolve()
    mesh_path = Path(args.mesh).resolve()
    out = Path(args.out).resolve()

    clear_scene()
    print(f"[rig] template={template}")
    tmpl = import_glb(template)
    arm = find_armature(tmpl)
    if not arm:
        raise RuntimeError("No Mixamo armature in template")
    src_meshes = mesh_objects(tmpl)
    if not src_meshes:
        raise RuntimeError("No skinned mesh on template for weight source")
    print(f"[rig] armature={arm.name} weight_sources={[m.name for m in src_meshes]}")

    # Fit template to target height (armature + source mesh)
    fit_height(src_meshes + [arm], args.height)

    print(f"[rig] mesh={mesh_path}")
    tgt_import = import_glb(mesh_path)
    tgt_meshes = mesh_objects(tgt_import)
    if not tgt_meshes:
        raise RuntimeError("No mesh in target GLB")

    fit_height(tgt_meshes, args.height)

    # Align target to source center (XY) so weights map better
    ok_s, smn, smx = world_bounds(src_meshes)
    ok_t, tmn, tmx = world_bounds(tgt_meshes)
    if ok_s and ok_t:
        sc = (smn + smx) * 0.5
        tc = (tmn + tmx) * 0.5
        delta = sc - tc
        delta.z = 0  # keep grounded
        for o in tgt_meshes:
            o.location += delta
    bpy.context.view_layer.update()

    src = src_meshes[0]
    ensure_single_user_mesh(src)

    for tgt in tgt_meshes:
        ensure_single_user_mesh(tgt)
        # Clear existing parent
        bpy.ops.object.select_all(action="DESELECT")
        tgt.select_set(True)
        bpy.context.view_layer.objects.active = tgt
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")

        # Transfer vertex groups (weights) from Mixamo mesh → target
        bpy.ops.object.select_all(action="DESELECT")
        src.select_set(True)
        tgt.select_set(True)
        bpy.context.view_layer.objects.active = tgt
        # Create empty groups matching source bone names first
        for vg in src.vertex_groups:
            if vg.name not in tgt.vertex_groups:
                tgt.vertex_groups.new(name=vg.name)

        try:
            bpy.ops.object.data_transfer(
                use_reverse_transfer=False,
                data_type="VGROUP_WEIGHTS",
                use_create=True,
                vert_mapping="POLYINTERP_NEAREST",
                layers_select_src="ALL",
                layers_select_dst="NAME",
                mix_mode="REPLACE",
                mix_factor=1.0,
            )
            print(f"[rig] weight transfer OK → {tgt.name} groups={len(tgt.vertex_groups)}")
        except Exception as e:
            print(f"[rig] data_transfer failed ({e}), trying bone heat…")
            bpy.ops.object.select_all(action="DESELECT")
            tgt.select_set(True)
            arm.select_set(True)
            bpy.context.view_layer.objects.active = arm
            bpy.ops.object.parent_set(type="ARMATURE_AUTO")
            print(f"[rig] bone-heat parent {tgt.name}")
            continue

        # Parent with existing groups (no re-auto)
        bpy.ops.object.select_all(action="DESELECT")
        tgt.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.parent_set(type="ARMATURE_NAME")

        # Ensure Armature modifier
        has_mod = any(m.type == "ARMATURE" for m in tgt.modifiers)
        if not has_mod:
            mod = tgt.modifiers.new(name="Armature", type="ARMATURE")
            mod.object = arm
            mod.use_vertex_groups = True
        else:
            for m in tgt.modifiers:
                if m.type == "ARMATURE":
                    m.object = arm
                    m.use_vertex_groups = True

        # Verify weights
        weighted = 0
        me = tgt.data
        for v in me.vertices:
            if v.groups:
                weighted += 1
        print(
            f"[rig] {tgt.name}: {weighted}/{len(me.vertices)} verts weighted, "
            f"vgroups={len(tgt.vertex_groups)}"
        )

    # Remove weight-source mesh(es) — keep armature + new mesh only
    for o in src_meshes:
        bpy.data.objects.remove(o, do_unlink=True)

    # Select export set
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for o in tgt_meshes:
        if o.name in bpy.data.objects:
            o.select_set(True)
    bpy.context.view_layer.objects.active = arm

    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_skins=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"[rig] wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
