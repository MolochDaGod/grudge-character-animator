"""Convert pirate lord FBX to compact GLB (≤20MB) for CF Pages."""
import bpy
import os

OUT_DIR = r"F:\GitHub\grudge-character-animator\artifacts\character-viewer\public\models\warlords\foundry\pirate-lords"
# Also write under assets/world so production prune keeps them
KEEP_DIR = r"F:\GitHub\grudge-character-animator\artifacts\character-viewer\public\assets\world\pirate-lords"

JOBS = [
    {
        "fbx": os.path.join(OUT_DIR, "scourge.fbx"),
        "png": os.path.join(OUT_DIR, "scourge.png"),
        "out_name": "scourge.glb",
        # recover fbx if deleted
        "fbx_src": r"D:\Games\Models\scourgefaith\Meshy_AI_Blazeheart_Berserker_0727023109_texture_fbx\Meshy_AI_Blazeheart_Berserker_0727023109_texture.fbx",
        "png_src": r"D:\Games\Models\scourgefaith\Meshy_AI_Blazeheart_Berserker_0727023109_texture_fbx\Meshy_AI_Blazeheart_Berserker_0727023109_texture.png",
    },
    {
        "fbx": os.path.join(OUT_DIR, "captain-john-wayne.fbx"),
        "png": os.path.join(OUT_DIR, "captain-john-wayne.png"),
        "out_name": "captain-john-wayne.glb",
        "fbx_src": r"D:\Games\Models\cptjohnwayne\Meshy_AI_Captain_John_Wayne_K_0725041036_texture_fbx\Meshy_AI_Captain_John_Wayne_K_0725041036_texture.fbx",
        "png_src": r"D:\Games\Models\cptjohnwayne\Meshy_AI_Captain_John_Wayne_K_0725041036_texture_fbx\Meshy_AI_Captain_John_Wayne_K_0725041036_texture.png",
    },
]


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures, bpy.data.actions):
        for block in list(coll):
            coll.remove(block)


def resize_images(max_px=1024):
    for img in bpy.data.images:
        if img.size[0] <= max_px and img.size[1] <= max_px:
            continue
        try:
            img.scale(min(max_px, img.size[0]), min(max_px, img.size[1]))
        except Exception as e:
            print("resize fail", img.name, e)


def convert(job):
    fbx = job["fbx"] if os.path.isfile(job["fbx"]) else job["fbx_src"]
    png = job["png"] if os.path.isfile(job["png"]) else job.get("png_src")
    if not os.path.isfile(fbx):
        print("MISSING", fbx)
        return
    clear_scene()
    print("IMPORT", fbx)
    bpy.ops.import_scene.fbx(filepath=fbx, automatic_bone_orientation=True)
    if png and os.path.isfile(png):
        img = bpy.data.images.load(png)
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                mat.use_nodes = True
            nt = mat.node_tree
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if not bsdf:
                continue
            if any(n.type == "TEX_IMAGE" for n in nt.nodes):
                continue
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    resize_images(1024)
    for out_dir in (OUT_DIR, KEEP_DIR):
        os.makedirs(out_dir, exist_ok=True)
        out = os.path.join(out_dir, job["out_name"])
        print("EXPORT", out)
        bpy.ops.export_scene.gltf(
            filepath=out,
            export_format="GLB",
            export_apply=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="JPEG",
            export_jpeg_quality=75,
            export_animations=True,
            export_skins=True,
        )
        print("SIZE", out, os.path.getsize(out) if os.path.isfile(out) else 0)


def main():
    # Also copy racalvin king into keep dir (re-export if huge)
    king_src = os.path.join(OUT_DIR, "racalvin-king.glb")
    if not os.path.isfile(king_src):
        king_src = r"C:\Users\nugye\Desktop\grudgeproduction\racalvinking.glb"
    if os.path.isfile(king_src):
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=king_src)
        resize_images(1024)
        for out_dir in (OUT_DIR, KEEP_DIR):
            os.makedirs(out_dir, exist_ok=True)
            out = os.path.join(out_dir, "racalvin-king.glb")
            bpy.ops.export_scene.gltf(
                filepath=out,
                export_format="GLB",
                export_apply=True,
                export_image_format="JPEG",
                export_jpeg_quality=75,
                export_animations=True,
                export_skins=True,
            )
            print("KING", out, os.path.getsize(out) if os.path.isfile(out) else 0)
    for job in JOBS:
        convert(job)


if __name__ == "__main__":
    main()
