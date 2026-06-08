// GLB serialization for composed characters.
//
// Two stages: (1) GLTFExporter turns the THREE scene graph (geometry + skins +
// skeleton + animation clips) into a binary glTF — with a plain, map-less
// material so Node needs no canvas/DOM; (2) gltf-transform attaches the body
// atlas texture and runs cleanup/compression.
//
// Texture format defaults to embedded PNG (loads in ANY glTF loader, zero
// extensions). `webp` opts into EXT_texture_webp (smaller, supported by
// three.GLTFLoader). `meshopt` opts into EXT_meshopt_compression (needs a
// MeshoptDecoder wired up on the client).
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { readFileSync } from "node:fs";

// GLTFExporter's binary writer packs the GLB through a browser FileReader/Blob,
// neither of which exists as a Node global. Blob IS available in Node 24; this
// minimal FileReader bridges it (readAsArrayBuffer / readAsDataURL — the two
// methods GLTFExporter uses) so the exporter runs headless.
let polyfilled = false;
function installExporterPolyfills(): void {
  if (polyfilled || typeof (globalThis as { FileReader?: unknown }).FileReader !== "undefined") {
    polyfilled = true;
    return;
  }
  class NodeFileReader {
    result: ArrayBuffer | string | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob): void {
      blob.arrayBuffer().then((ab) => {
        this.result = ab;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob: Blob): void {
      blob.arrayBuffer().then((ab) => {
        const b64 = Buffer.from(ab).toString("base64");
        this.result = `data:${blob.type || "application/octet-stream"};base64,${b64}`;
        this.onloadend?.();
      });
    }
  }
  (globalThis as { FileReader?: unknown }).FileReader = NodeFileReader;
  polyfilled = true;
}

export type TextureFormat = "png" | "webp";

export interface GlbExportOptions {
  /** Body-atlas image on disk, or null for an untextured GLB (e.g. anim bank). */
  texturePath?: string | null;
  /** Embedded texture format (default "png" for maximum loader compatibility). */
  textureFormat?: TextureFormat;
  /** Apply EXT_meshopt_compression (client needs a MeshoptDecoder). */
  meshopt?: boolean;
}

// glTF samples textures with flipY=false; the pack's UVs were authored against
// flipY=true atlases, so the image is flipped vertically here to preserve the
// runtime appearance. (Visual correctness is unverifiable in the headless
// sandbox — no GPU; documented as an assumption.)
async function encodeAtlas(
  texturePath: string,
  format: TextureFormat,
): Promise<{ data: Uint8Array; mime: string }> {
  const pipeline = sharp(readFileSync(texturePath)).flip();
  if (format === "webp") {
    return { data: new Uint8Array(await pipeline.webp({ lossless: true }).toBuffer()), mime: "image/webp" };
  }
  return { data: new Uint8Array(await pipeline.png().toBuffer()), mime: "image/png" };
}

/** Serialize a composed group + clips to a self-contained binary GLB. */
export async function exportCharacterGlb(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
  opts: GlbExportOptions = {},
): Promise<Uint8Array> {
  installExporterPolyfills();
  const exporter = new GLTFExporter();
  const arrayBuffer = (await exporter.parseAsync(root, {
    binary: true,
    onlyVisible: true,
    animations: clips,
    includeCustomExtensions: false,
  })) as ArrayBuffer;

  const io = new NodeIO().registerExtensions([EXTTextureWebP, EXTMeshoptCompression]);
  const doc = await io.readBinary(new Uint8Array(arrayBuffer));
  const docRoot = doc.getRoot();

  if (opts.texturePath) {
    const format = opts.textureFormat ?? "png";
    const { data, mime } = await encodeAtlas(opts.texturePath, format);
    if (format === "webp") doc.createExtension(EXTTextureWebP);
    const texture = doc.createTexture("body_atlas").setImage(data).setMimeType(mime);
    for (const material of docRoot.listMaterials()) {
      material.setBaseColorTexture(texture);
      material.setBaseColorFactor([1, 1, 1, 1]);
      material.setMetallicFactor(0);
      material.setRoughnessFactor(1);
    }
  }

  // Merge duplicate accessors/materials and drop anything unused.
  await doc.transform(dedup(), prune());

  if (opts.meshopt) {
    await MeshoptEncoder.ready;
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    await doc.transform(meshopt({ encoder: MeshoptEncoder }));
  }

  return io.writeBinary(doc);
}

export interface GlbStats {
  meshes: number;
  primitives: number;
  materials: number;
  textures: number;
  animations: number;
  nodes: number;
  skins: number;
  bytes: number;
}

/** Read a GLB back and report structural counts (headless validity check). */
export async function inspectGlb(glb: Uint8Array): Promise<GlbStats> {
  const io = new NodeIO().registerExtensions([EXTTextureWebP, EXTMeshoptCompression]);
  const doc = await io.readBinary(glb);
  const r = doc.getRoot();
  return {
    meshes: r.listMeshes().length,
    primitives: r.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0),
    materials: r.listMaterials().length,
    textures: r.listTextures().length,
    animations: r.listAnimations().length,
    nodes: r.listNodes().length,
    skins: r.listSkins().length,
    bytes: glb.byteLength,
  };
}
