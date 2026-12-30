import * as T from "three";

// The catalog and procedural part drawings are in mm. The scene is in metres.
export const mm = (n: number) => n / 1000;

function relief(braid: boolean) {
  const size = 128,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4,
        a = Math.sin(((x + y) * Math.PI) / 8),
        b = Math.cos(((x - y) * Math.PI) / 8);
      const grain =
        Math.sin(y * 343.34 + x * 0.12) * 0.7 +
        Math.sin(x * 255.5 + y * 931) * 0.3;
      data.set(
        [
          128 + (braid ? 18 * (a + b) : 2 * grain),
          128 + (braid ? 18 * (a - b) : 11 * grain),
          250,
          255,
        ],
        i,
      );
    }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.repeat.set(braid ? 19 : 2, 1);
  map.needsUpdate = true;
  return map;
}
export function materials(color: string) {
  const brushed = relief(false),
    braid = relief(true);
  const all = new Set<T.MeshStandardMaterial>();
  function standard(
    hex: number | string,
    metalness: number,
    roughness: number,
    props: T.MeshStandardMaterialParameters = {},
  ) {
    const m = new T.MeshStandardMaterial({
      color: hex,
      metalness,
      roughness,
      emissiveIntensity: 0,
      ...props,
    });
    all.add(m);
    return m;
  }
  function physical(
    hex: number | string,
    metalness: number,
    roughness: number,
    props: T.MeshPhysicalMaterialParameters = {},
  ) {
    const m = new T.MeshPhysicalMaterial({
      color: hex,
      metalness,
      roughness,
      emissiveIntensity: 0,
      ...props,
    });
    all.add(m);
    return m;
  }
  const anodizedAluminumDark = physical("#2a2c30", 1, 0.35, {
    anisotropy: 0.4,
    normalMap: brushed,
  });
  const anodizedAluminumSilver = physical("#c9ccd1", 1, 0.28, {
    anisotropy: 0.6,
    normalMap: brushed,
  });
  const steelBlackPowder = standard("#151618", 0.2, 0.75);
  const plasticMatteBlack = standard("#121314", 0, 0.65);
  const plasticGlossBlack = physical("#0d0d0e", 0, 0.15, {
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const rubber = standard("#0b0b0b", 0, 0.9);
  const pcbBlack = standard("#141816", 0, 0.55);
  const goldContacts = standard("#d4a54a", 1, 0.25);
  const copper = standard("#b8734a", 1, 0.3);
  // Alpha fallback avoids a second transmission render of the whole assembly.
  const temperedGlass = physical("#15212c", 0.12, 0.03, {
    ior: 1.5,
    thickness: mm(4),
    attenuationColor: new T.Color("#d8e6ea"),
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
    specularIntensity: 0.85,
    clearcoat: 0.4,
    clearcoatRoughness: 0.05,
  });
  const diffuserPlastic = physical("#dceaf0", 0, 0.5, {
    transmission: 0.6,
    thickness: mm(2),
  });
  const rgbEmissive =
    color === "#151921"
      ? plasticMatteBlack
      : standard("#111519", 0, 0.35, {
          emissive: new T.Color(color),
          emissiveIntensity: 2.2,
          toneMapped: false,
        });
  const braidedSleeve = standard("#1a1a1a", 0, 0.8, { normalMap: braid });
  const titanium = standard("#555962", 0.85, 0.36, { normalMap: brushed });
  const white = standard("#c3c6cb", 0.48, 0.38);
  const rotor = standard(
    color === "#151921"
      ? "#525862"
      : new T.Color("#778494").lerp(new T.Color(color), 0.25).getHex(),
    0.24,
    0.39,
    { vertexColors: true },
  );
  const darkRotor = standard("#383c42", 0.17, 0.5, { vertexColors: true });
  const frosted = standard("#a3b9c5", 0.08, 0.52, {
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const founders = standard("#756e65", 0.86, 0.31, { normalMap: brushed });
  const caseSteel = standard("#18191b", 0.56, 0.48, { flatShading: true });
  const conflict = standard("#ad2929", 0.3, 0.45);
  const decals = new Map<T.Texture, T.MeshStandardMaterial>();
  function decal(map: T.Texture) {
    if (!decals.has(map))
      decals.set(map, standard(0xffffff, 0.04, 0.53, { map, alphaTest: 0.4 }));
    return decals.get(map)!;
  }
  return {
    anodizedAluminumDark,
    anodizedAluminumSilver,
    steelBlackPowder,
    plasticMatteBlack,
    plasticGlossBlack,
    rubber,
    pcbBlack,
    goldContacts,
    copper,
    temperedGlass,
    diffuserPlastic,
    rgbEmissive,
    braidedSleeve,
    titanium,
    white,
    conflict,
    caseSteel,
    founders,
    rotor,
    darkRotor,
    frosted,
    decal,
    dispose() {
      all.forEach((m) => m.dispose());
      decals.forEach((_, map) => map.dispose());
      braid.dispose();
      brushed.dispose();
    },
  };
}

/** One owned palette per visual. All zones with the same finish share a material. */
export function visualMaterials(
  colors: { body: string; trim: string },
  zones: readonly { color: string; intensity?: number }[],
) {
  const base = materials("#151921");
  const body = base.anodizedAluminumDark;
  body.color.set(colors.body);
  body.metalness = 0.68;
  const trim = base.anodizedAluminumSilver;
  trim.color.set(colors.trim);
  trim.metalness = 0.78;
  const lights = new Map<string, T.MeshStandardMaterial>();
  const leds = zones.map(({ color, intensity = 2 }) => {
    const key = color + "/" + intensity;
    let led = lights.get(key);
    if (!led) {
      led = new T.MeshStandardMaterial({
        color: 0x15181c,
        roughness: 0.36,
        emissive: color,
        emissiveIntensity: intensity,
        toneMapped: false,
      });
      lights.set(key, led);
    }
    return led;
  });
  return {
    ...base,
    body,
    trim,
    leds,
    dispose() {
      lights.forEach((light) => light.dispose());
      base.dispose();
    },
  };
}
export function semanticMaterial(tag: string, source: T.Material) {
  const base = source as T.MeshStandardMaterial;
  if (tag.startsWith("GLASS_"))
    return new T.MeshPhysicalMaterial({
      color: base.color ?? 0xffffff,
      map: base.map,
      transmission: 1,
      thickness: 0.004,
      roughness: 0.03,
    });
  if (tag.startsWith("RGB_")) {
    const m = base.isMeshStandardMaterial
      ? base.clone()
      : new T.MeshStandardMaterial();
    if (!m.emissive.getHex())
      m.emissive.copy(m.color.getHex() ? m.color : new T.Color(0x66efff));
    m.emissiveIntensity = Math.max(3, m.emissiveIntensity);
    m.toneMapped = false;
    return m;
  }
  return source;
}
