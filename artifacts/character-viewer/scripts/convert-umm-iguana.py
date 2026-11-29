"""Convert UMMORPG FantasyPack1 iguana.fbx → GLB with skins + sampled anims."""
import bpy
import sys

fbx = sys.argv[sys.argv.index("--") + 1]
out = sys.argv[sys.argv.index("--") + 2]
tex = sys.argv[sys.argv.index("--") + 3] if len(sys.argv) > sys.argv.index("--") + 3 else ""

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(
    filepath=fbx,
    automatic_bone_orientation=True,
    use_anim=True,
    ignore_leaf_bones=False,
)

if tex:
    img = bpy.data.images.load(tex)
    for mat in bpy.data.materials:
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_animations=True,
    export_skins=True,
    export_apply=True,
    export_force_sampling=True,
    export_nla_strips=True,
    export_anim_single_armature=True,
)
print("exported", out)
