// THE STUDIO. The cases are lit the way a lacquered product is shot: by what they reflect. Two small sets, one for a
// light ground and one for a dark one, each a room with soft panels placed where the cases' faces and rims will mirror
// them (large sources shape the reflections; a dark card gives the light set its edges). Each is baked once into a
// prefiltered environment. One soft key lamp adds the shadow each case throws on the one behind it.
import { BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type Texture, type WebGLRenderer } from "three";

type Panel = [w: number, h: number, power: number, x: number, y: number, z: number, tint?: number];

const SETS: Record<"light" | "dark", { room: number; panels: Panel[] }> = {
  // a dark room: the key softbox high on the right in front (the faces are turned that way), a long strip on the left
  // for the rims and the sides of the cases behind, a low wide bounce the glass picks up as its soft band, a rim from
  // behind on top
  dark: {
    room: 0.03,
    panels: [
      [3.4, 2.4, 7.5, 3.0, 2.6, 3.4],
      [0.5, 4.6, 5.0, -3.9, 0.6, 0.8],
      [4.4, 1.3, 0.85, 3.2, -1.9, 3.6],
      // the rim from behind, wide and soft: the cases' top faces mirror it as one long edge of light
      [6.5, 1.4, 2.2, -0.5, 3.4, -3.0],
      [6.0, 6.0, 0.5, 0, 3.95, 0],
      // behind on the left, where the cases' left sides look (they face away from the key): a strip that starts at
      // their eye line and goes up, so every side wall is lit from its top and falls off toward its foot, and the
      // round-over of each edge carries a line of light. The side keeps its skin's colour (a brighter or lower strip
      // washes all ten sides to the same silver)
      [1.4, 2.4, 1.9, -3.83, 1.3, -3.2],
      // a wide dim fill high behind on the left: the cases' rounded top left corners look there, and against a black
      // room each one showed a black cap beside its highlight
      [4.2, 3.0, 0.7, -2.7, 2.7, -3.5],
      // the sheen card: just off the corner of what the screens' glass mirrors at rest, so a soft wedge of light sits
      // in the top right corner of each screen and crosses the glass when the stack turns
      [2.2, 1.5, 6.0, 4.56, 0.17, 2.03],
    ],
  },
  // a white cove: light from everywhere, so the lacquer reads as porcelain; the key still leads from the right, and two
  // dark cards (left, and low in front) put a dark line into every rim so the cases keep their edges on a white page
  light: {
    room: 1.15,
    panels: [
      [3.4, 2.4, 6.0, 3.0, 2.6, 3.4],
      [1.6, 5.0, 0.04, -3.9, 0.2, 1.2],
      [4.6, 1.0, 0.1, 2.6, -2.6, 3.4],
      [3.2, 0.6, 4.0, -1.6, 3.2, -3.2],
      [6.0, 6.0, 1.6, 0, 3.95, 0],
      // the sheen card (see the dark set): in a white room it has to be much brighter than the walls to read
      [2.2, 1.5, 9.0, 4.56, 0.17, 2.03],
    ],
  },
};

function set(theme: "light" | "dark"): Scene {
  const s = new Scene(), def = SETS[theme];
  s.add(new Mesh(new BoxGeometry(12, 8, 12), new MeshBasicMaterial({ color: new Color().setScalar(def.room), side: BackSide })));
  for (const [w, h, power, x, y, z] of def.panels) {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color().setScalar(power) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  return s;
}

export type Studio = {
  env: Record<"light" | "dark", Texture>;
  key: DirectionalLight;
  /** how strongly each set lights the cases: [environment, key lamp] */
  level: Record<"light" | "dark", [number, number]>;
  /** bakes both sets again: a lost WebGL context takes the baked render targets with it (the keyed case, keyed.ts) */
  rebake(): void;
  dispose(): void;
};

export function buildStudio(renderer: WebGLRenderer): Studio {
  const bakeBoth = () => {
    const pmrem = new PMREMGenerator(renderer);
    const bake = (theme: "light" | "dark") => {
      const s = set(theme), t = pmrem.fromScene(s, 0.035).texture;
      s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
      return t;
    };
    const both = { light: bake("light"), dark: bake("dark") };
    pmrem.dispose();
    return both;
  };
  const env = bakeBoth();
  // the key: high, right, in front. Its only visible work is the soft shadow each case lays on the next one back.
  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(2.6, 3.2, 4.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.blurSamples = 12;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  const c = key.shadow.camera;
  c.left = -2.1; c.right = 1.3; c.top = 1.6; c.bottom = -1.4; c.near = 2; c.far = 12;
  return {
    env, key, level: { light: [0.62, 1.5], dark: [1.0, 1.9] },
    rebake() { const old = { ...env }; Object.assign(env, bakeBoth()); old.light.dispose(); old.dark.dispose(); },
    dispose() { env.light.dispose(); env.dark.dispose(); key.dispose(); },
  };
}
