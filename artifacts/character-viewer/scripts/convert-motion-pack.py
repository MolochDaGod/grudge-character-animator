"""Convert Ra Calvin Mixamo motion pack FBX → GLB (animation-only).

Writes under public/assets/world/pirate-lords/motion so CF Pages serves them.
"""
import bpy
import os
import sys

MOTION_DIR = r"F:\GitHub\grudge-character-animator\artifacts\character-viewer\public\assets\world\pirate-lords\motion"


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (
        bpy.data.meshes,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.armatures,
        bpy.data.actions,
        bpy.data.armatures,
    ):
        for block in list(coll):
            try:
                coll.remove(block)
            except Exception:
                pass


def convert_one(fbx_path: str, out_path: str) -> bool:
    if not os.path.isfile(fbx_path):
        print("MISSING", fbx_path)
        return False
    clear_scene()
    print("IMPORT", fbx_path)
    bpy.ops.import_scene.fbx(
        filepath=fbx_path,
        automatic_bone_orientation=True,
        use_anim=True,
    )
    # Drop mesh/geo if any — we only need armature + action
    for obj in list(bpy.data.objects):
        if obj.type == "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)
    print("EXPORT", out_path)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_animations=True,
        export_apply=False,
        export_skins=True,
        export_texcoords=False,
        export_normals=False,
        export_materials="NONE",
        export_yup=True,
    )
    size = os.path.getsize(out_path) if os.path.isfile(out_path) else 0
    print("OK", out_path, size)
    return size > 0


def main():
    os.makedirs(MOTION_DIR, exist_ok=True)
    fbxs = sorted(f for f in os.listdir(MOTION_DIR) if f.lower().endswith(".fbx"))
    if not fbxs:
        print("NO FBX in", MOTION_DIR)
        sys.exit(1)
    ok = 0
    for name in fbxs:
        stem = os.path.splitext(name)[0]
        fbx = os.path.join(MOTION_DIR, name)
        glb = os.path.join(MOTION_DIR, stem + ".glb")
        # Always rebuild so pack is complete
        if convert_one(fbx, glb):
            ok += 1
        else:
            print("FAIL", name)
    print(f"DONE {ok}/{len(fbxs)}")
    sys.exit(0 if ok == len(fbxs) else 2)


if __name__ == "__main__":
    main()
