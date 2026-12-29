import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  FrontSide,
  Group,
  HemisphereLight,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SpotLight,
  SRGBColorSpace,
  type ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import type { Body, Rhythm } from '../body/load.ts';
import { familyOf } from '../body/families.ts';
import type { Way } from '../body/scan.ts';
import { type Setting, TORSO } from '../body/subjects.ts';
import type { Bundle } from '../body/fibres.ts';
import type { Answer, Spots } from '../body/spots.ts';
import { bend, mixAt, type Mover } from './beat.ts';
import { Fibres } from './fibres.ts';
import { GRAIN, GRAIN_NORMAL, GRAIN_VERTEX, type Grain } from './grain.ts';
import { SpotField } from './spots.ts';
import { Lens } from './stage.ts';
import { applyWarmth } from './warmth.ts';
import type { View } from '../state/look.ts';

/** Milliseconds for something to go, or to come back. */
const FADE = 420;
const SLIP = 5;
/** Height of the bar at the bottom, in pixels. */
const BAR = 72;

export interface Shown {
  /** 1 as usual, 0 gone, and what lies between is seen through. */
  readonly much: (id: string) => number;
  readonly marked: ReadonlySet<string>;
  /** 0 as in life, 1 all apart. */
  readonly apart: number;
  /** Only a shine at the edges is left of what is seen through. */
  readonly isGlass: boolean;
  /** Whether the colour of a fibre tells its direction. */
  readonly isByWay: boolean;
  readonly spots: Answer | null;
}

export interface Cutting {
  readonly way: Way;
  /** In mm from the middle of the scan. */
  readonly at: number;
  readonly picture: HTMLCanvasElement | null;
  /** Of the picture: its low and high end in mm from the middle, to her left, up and front. */
  readonly low: readonly [number, number, number];
  readonly high: readonly [number, number, number];
  /** For slices that lie askew: which way is kept, and the picture from its upper left around it. */
  readonly tilt?: { readonly normal: readonly number[]; readonly corners: readonly number[] };
}

export interface EngineEvents {
  onHover(id: string | null, x: number, y: number): void;
  onClick(id: string | null): void;
  onDoubleClick(id: string | null): void;
  onTurned(): void;
  onLost(): void;
  /** A picture was drawn, so what floats over it may have to move. */
  onDrawn?(): void;
  /** Another moment of the beat is there. */
  onMoment(moment: number): void;
}

interface Piece {
  readonly id: string;
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial | MeshPhysicalMaterial>;
  /** 1 for a part that stays solid in a brain of glass. */
  readonly solid: { value: number };
  readonly away: Vector3;
  readonly middle: Vector3;
  readonly color: Color;
  now: number;
  wanted: number;
  readonly mover: (Mover & { phase: number; isStale: boolean }) | null;
}

export class BodyEngine {
  readonly canvas: HTMLCanvasElement;
  private readonly host: HTMLElement;
  private readonly events: EngineEvents;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 0.5, 120);
  private readonly controls: OrbitControls;
  readonly lamp = new DirectionalLight('#fff4e8', 2.7);
  private readonly rim = new DirectionalLight('#9db8ff', 1.1);
  private readonly body = new Group();
  readonly sky = new HemisphereLight('#ffeadb', '#4a3236', 1.25);
  /** Hangs over the table, a little to the left of whoever looks. */
  readonly spot = new SpotLight('#ffdcb0', 0, 0, 0.5, 1, 1.6);
  private readonly table: Mesh<BufferGeometry, MeshStandardMaterial>;
  private lens: Lens | null = null;
  private fibres: Fibres | null = null;
  private field: SpotField | null = null;
  private isRunning = true;
  /** How far the brain has turned to glass, and how far it should. */
  private readonly glass = { value: 0 };
  private wantedGlass = 0;
  private rhythm: Rhythm | null = null;
  private mix = new Float32Array();
  /** Where in the beat it is, from 0 to 1. */
  private phase = 0;
  private moment = -1;
  private still: number | null = null;
  private pace = 1;
  private checked = 0;
  private isLensWanted = true;
  /** The distance that is sharp. */
  private focus = 0;
  private wantedFocus = 0;
  private picked: Vector3 | null = null;
  private setting: Setting = TORSO.setting;
  private readonly plane = new Plane(new Vector3(0, -1, 0), 0);
  private readonly slice: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly watching: ResizeObserver;
  private readonly listening = new AbortController();
  private pieces: Piece[] = [];
  private texture: CanvasTexture | null = null;
  /** Which part the picture of the cut shows at a place, from 0 to 1 across and up. */
  partAt: ((u: number, v: number) => { id: string | null } | null) | null = null;
  private isCut = false;
  private isTilted = false;
  private apart = 0;
  private wantedApart = 0;
  private request = 0;
  private last = 0;
  private flight: { from: Vector3; to: Vector3; eye: Vector3; end: Vector3; start: number } | null =
    null;
  private pointer: { x: number; y: number } | null = null;
  private hovered: string | null = null;
  private isGone = false;
  private isFitted = true;

  constructor(host: HTMLElement, events: EngineEvents) {
    this.host = host;
    this.events = events;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    host.append(this.canvas);
    this.renderer.setClearColor('#161112');
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.add(this.body, this.sky);
    this.table = tableOf();
    this.table.visible = false;
    this.spot.visible = false;
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(2048, 2048);
    this.spot.shadow.radius = 5;
    this.spot.shadow.bias = -0.0004;
    this.spot.shadow.normalBias = 0.05;
    this.spot.shadow.camera.near = 3;
    this.spot.shadow.camera.far = 40;
    this.scene.add(this.table, this.spot, this.spot.target);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.radius = 3;
    this.lamp.shadow.bias = -0.0006;
    this.lamp.shadow.normalBias = 0.03;
    Object.assign(this.lamp.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 40 });
    this.scene.add(this.lamp, this.lamp.target, this.rim);
    const square = new BufferGeometry();
    square.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    square.setAttribute('uv', new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
    square.setIndex([0, 2, 1, 0, 3, 2]);
    this.slice = new Mesh(
      square,
      new MeshBasicMaterial({
        side: DoubleSide,
        alphaTest: 0.5,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.slice.visible = false;
    this.slice.frustumCulled = false;
    this.scene.add(this.slice);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 70;
    this.controls.addEventListener('change', () => this.schedule());
    this.controls.addEventListener('start', () => {
      this.flight = null;
      this.isFitted = false;
      events.onTurned();
    });
    // Again once it has come to rest, so that the address holds where one actually stopped.
    this.controls.addEventListener('end', () => events.onTurned());
    this.watching = new ResizeObserver(() => {
      this.measure();
      if (this.isFitted) this.look(...this.angles, true);
      this.schedule();
    });
    this.watching.observe(host);
    this.listen();
    this.measure();
    this.fit(true);
  }

  // ── What there is ────────────────────────────────────────────────────────

  /** Takes away everything, before another scan comes. */
  clear(): void {
    for (const { mesh } of this.pieces) {
      this.body.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.pieces = [];
    this.rhythm = null;
    this.fibres?.dispose();
    this.fibres = null;
    this.field?.dispose();
    this.field = null;
    this.hovered = null;
    this.slice.visible = false;
    this.schedule();
  }

  setBody(
    body: Body,
    setting: Setting,
    looks: (id: string) => { color: string; away: readonly [number, number, number] },
  ): void {
    this.clear();
    this.setting = setting;
    const { isStaged } = setting;
    const [MM, SCALE] = [1 / setting.unit, 1 / setting.unit / 20];
    this.spot.visible = isStaged;
    this.table.visible = isStaged;
    this.lamp.castShadow = !isStaged;
    this.lamp.intensity = isStaged ? 0.55 : 2.7;
    this.rim.intensity = isStaged ? 1.3 : 1.1;
    this.sky.intensity = isStaged ? 0.75 : 1.25;
    this.picked = null;
    // The corners are counted in twentieths of a millimetre.
    this.rhythm = body.beat
      ? { ...body.beat, amounts: body.beat.amounts.map((one) => one.map((v) => 20 * v)) }
      : null;
    this.mix = new Float32Array(body.beat?.amounts[0]!.length ?? 0);
    this.moment = -1;
    // The new parts don’t know yet that she is cut.
    this.isCut = false;
    const middle = body.size.map((n) => (n * body.mm) / 2) as [number, number, number];
    this.pieces = body.parts.map((part) => {
      const geometry = new BufferGeometry();
      const mover = part.moves ? moverOf(part) : null;
      if (mover) {
        geometry.setAttribute('position', mover.at);
        geometry.setAttribute('normal', mover.ways);
      } else {
        const at = new InterleavedBuffer(part.at, 4);
        geometry.setAttribute('position', new InterleavedBufferAttribute(at, 3, 0, false));
        const ways = new InterleavedBuffer(part.ways, 4);
        geometry.setAttribute('normal', new InterleavedBufferAttribute(ways, 3, 0, true));
      }
      // How much light gets into each hollow.
      const light = new Uint8Array(3 * (part.ways.length / 4));
      for (let i = 0; i < light.length / 3; i++) {
        const lit = part.ways[4 * i + 3]!;
        const v = isStaged ? 14 + 1.9 * lit : Math.min(255, 24 + 1.9 * lit);
        light.fill(v, 3 * i, 3 * i + 3);
      }
      geometry.setAttribute('color', new BufferAttribute(light, 3, true));
      geometry.setIndex(new BufferAttribute(part.corners, 1));
      geometry.computeBoundingSphere();
      geometry.boundsTree = new MeshBVH(geometry, { indirect: true });
      const { color, away } = looks(part.id);
      this.colorOf = (id) => looks(id).color;
      const material = isStaged
        ? // Moist, and with a warm shine at the edges, where light goes through.
          new MeshPhysicalMaterial({
            color,
            roughness: 0.56,
            vertexColors: true,
            clearcoat: 0.35,
            clearcoatRoughness: 0.42,
            sheen: 0.5,
            sheenRoughness: 0.5,
            sheenColor: new Color('#ff9c78').multiplyScalar(0.35),
          })
        : new MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, vertexColors: true });
      material.clipShadows = true;
      const solid = { value: 1 };
      let grain: Grain | null = null;
      if (mover && setting.axis) {
        geometry.setAttribute('rest', new BufferAttribute(mover.rest, 3));
        const { center } = geometry.boundingSphere!;
        const strands = familyOf(part.id)?.group === 'wall' ? 1 : 0;
        grain = { strands, axis: setting.axis, middle: [center.x, center.y, center.z] };
      }
      if (isStaged) asGlass(material, this.glass, solid, setting.glass, grain, SCALE * 20);
      const mesh = new Mesh(geometry, material);
      mesh.raycast = acceleratedRaycast;
      mesh.scale.setScalar(SCALE);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = part.id;
      mesh.frustumCulled = !mover;
      this.body.add(mesh);
      return {
        id: part.id,
        mesh,
        solid,
        away: new Vector3(...away),
        middle: new Vector3(
          (middle[0] - part.middle[0]) * MM,
          (part.middle[2] - middle[2]) * MM,
          (part.middle[1] - middle[1]) * MM,
        ),
        color: new Color(color),
        now: 1,
        wanted: 1,
        mover,
      };
    });
    this.schedule();
  }

  setFibres(bundles: readonly Bundle[]): void {
    this.fibres?.dispose();
    this.fibres = null;
    if (!this.setting.isStaged) return;
    this.fibres = new Fibres(bundles, 1 / this.setting.unit / 20, this.colorOf);
    this.scene.add(this.fibres.group);
    this.schedule();
  }
  private colorOf: (id: string) => string = () => '#fff';

  setSpots(spots: Spots): void {
    this.field?.dispose();
    this.field = new SpotField(spots, this.setting.unit);
    this.scene.add(this.field.mesh);
    this.schedule();
  }

  run(on: boolean): void {
    this.isRunning = on;
    this.schedule();
  }

  /** Lets the heart beat, or stops it at one moment. 1 is as fast as it really was. */
  setBeat(still: number | null, pace: number, instantly = false): void {
    this.still = still;
    this.pace = pace;
    if (instantly && still !== null && this.rhythm) this.phase = still / this.rhythm.moments;
    this.schedule();
  }

  /** One step on in the beat. Tells whether it goes on. */
  private beat(passed: number, isSudden: boolean): boolean {
    const { rhythm, still } = this;
    if (!rhythm) return false;
    let isMoving = true;
    if (still === null) this.phase = (this.phase + (passed * this.pace) / rhythm.ms) % 1;
    else {
      // The shorter way round.
      const wanted = still / rhythm.moments;
      const off = ((((wanted - this.phase + 0.5) % 1) + 1) % 1) - 0.5;
      isMoving = !isSudden && Math.abs(off) > 0.002;
      this.phase = isMoving ? (this.phase + off * Math.min(1, passed / 80) + 1) % 1 : wanted;
    }
    mixAt(rhythm, this.phase, this.mix);
    for (const { mover, now, wanted } of this.pieces) {
      if (!mover || mover.phase === this.phase || Math.max(now, wanted) < 0.01) continue;
      bend(mover, this.mix);
      mover.phase = this.phase;
      mover.isStale = true;
    }
    const moment = Math.round(this.phase * rhythm.moments) % rhythm.moments;
    if (moment !== this.moment) this.events.onMoment((this.moment = moment));
    return isMoving;
  }

  /** What the pointer is searched with has to follow the beat, but not at every picture. */
  private follow(): void {
    const now = performance.now();
    if (!this.rhythm || now - this.checked < 70) return;
    this.checked = now;
    for (const { mesh, mover } of this.pieces) {
      if (!mover?.isStale) continue;
      mesh.geometry.boundsTree?.refit();
      mover.isStale = false;
    }
  }

  show({ much, marked, apart, isGlass, isByWay, spots }: Shown, instantly = false): void {
    this.picked = null;
    let count = 0;
    const sum = new Vector3();
    for (const { id, middle, away } of this.pieces) {
      if (!marked.has(id)) continue;
      sum.add(middle).addScaledVector(away, apart);
      count++;
    }
    if (count) this.picked = sum.divideScalar(count);
    this.picked ??= this.fibres?.middleOf(marked)?.middle ?? null;
    this.fibres?.color(isByWay);
    this.fibres?.show(much, marked, instantly);
    this.field?.show(spots, instantly);
    // The slice steps back behind the spots that stand on it.
    this.slice.material.color.setScalar(spots ? 0.09 : 1);
    this.wantedGlass = isGlass ? 1 : 0;
    if (instantly) this.glass.value = this.wantedGlass;
    for (const piece of this.pieces) {
      piece.wanted = much(piece.id);
      const { material } = piece.mesh;
      const isMarked = marked.has(piece.id);
      material.emissive
        .copy(piece.color)
        .multiplyScalar(isMarked ? (this.setting.isStaged ? 0.3 : 0.55) : 0);
    }
    const isOther = this.wantedApart !== apart;
    this.wantedApart = apart;
    if (instantly) {
      for (const piece of this.pieces) piece.now = piece.wanted;
      this.apart = apart;
    }
    this.place();
    if (isOther && this.isFitted) this.look(...this.angles, instantly);
    this.schedule();
  }

  /** Takes away what lies beyond, and shows the scan there. */
  setCut(cut: Cutting | null): void {
    const isOther = this.isCut !== (cut !== null);
    this.isCut = cut !== null;
    this.slice.visible = !!cut?.picture;
    if (cut) {
      const { way, at, low, high, picture, tilt } = cut;
      const MM = 1 / this.setting.unit;
      const here = at * MM;
      if (way === 'top') this.plane.set(new Vector3(0, -1, 0), here);
      else if (way === 'front') this.plane.set(new Vector3(0, 0, -1), here);
      else this.plane.set(new Vector3(-1, 0, 0), here);
      const [l, b, f] = low.map((v) => v * MM) as [number, number, number];
      const [r, t, n] = high.map((v) => v * MM) as [number, number, number];
      // From the upper left of the picture, around it.
      if (tilt) {
        const [a, b, c] = tilt.corners.map((v) => v * MM);
        this.plane.setFromNormalAndCoplanarPoint(new Vector3(...tilt.normal), new Vector3(a, b, c));
      }
      this.isTilted = !!tilt;
      // A hair’s breadth in front, or the edges of the parts would flicker through it.
      this.slice.position.copy(this.plane.normal).multiplyScalar(-0.2 * MM);
      const corners = tilt
        ? tilt.corners.map((v) => v * MM)
        : way === 'top'
          ? [l, here, n, r, here, n, r, here, f, l, here, f]
          : way === 'front'
            ? [l, t, here, r, t, here, r, b, here, l, b, here]
            : [here, t, n, here, t, f, here, b, f, here, b, n];
      const place = this.slice.geometry.getAttribute('position') as BufferAttribute;
      place.set(corners);
      place.needsUpdate = true;
      this.slice.geometry.computeBoundingSphere();
      if (picture) {
        if (this.texture?.image !== picture) {
          this.texture?.dispose();
          this.texture = new CanvasTexture(picture);
          this.texture.colorSpace = SRGBColorSpace;
          this.texture.magFilter = LinearFilter;
          this.texture.minFilter = LinearFilter;
          this.texture.generateMipmaps = false;
          this.slice.material.map = this.texture;
          this.slice.material.needsUpdate = true;
        }
        this.texture.needsUpdate = true;
      }
    }
    // Stubs of 4 mm show where each bundle goes through the slice.
    this.fibres?.cut(cut && this.plane, 4 / this.setting.unit);
    if (isOther) {
      for (const { mesh } of this.pieces) {
        mesh.material.clippingPlanes = this.isCut ? [this.plane] : null;
        mesh.material.side = this.isCut ? DoubleSide : FrontSide;
        mesh.material.needsUpdate = true;
      }
    }
    this.schedule();
  }

  // ── The view ─────────────────────────────────────────────────────────────

  /** All of her, from the front and a little from the side. */
  fit(instantly = false): void {
    this.frameBox = null;
    this.look(this.setting.turn, this.setting.tip, instantly);
  }

  /** From above, the front or the side, so that a cut can be seen. */
  face(way: Way, instantly = false): void {
    if (this.isTilted) {
      // From where the picture is the right way round, but askew, so that the rest is seen behind it.
      const from = this.plane.normal.clone().negate();
      from.add(from.y > -0.6 ? new Vector3(0, 0.95, 0.2) : new Vector3(0.3, 0, 0.75)).normalize();
      this.frameBox = null;
      return this.look(Math.atan2(from.x, from.z), Math.asin(from.y), instantly);
    }
    // Cut across, only what lies below is left to look at.
    this.frameBox =
      way === 'top'
        ? {
            middle: this.plane.constant,
            high: this.setting.cutHigh,
            wide: this.setting.cutWide,
          }
        : null;
    if (way === 'top') this.look(0.3, 0.8, instantly);
    else this.look(way === 'front' ? 0.3 : 1.15, 0.08, instantly);
  }

  /** Close to the spots, from nearly straight ahead. */
  faceSpots(instantly = false): void {
    if (!this.field) return;
    const { middle, wide, high } = this.field.box;
    const { clientWidth, clientHeight } = this.host;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const aspect = Math.max(0.2, clientWidth / Math.max(1, clientHeight));
    // The two bars take away from the height.
    const free = Math.max(0.5, 1 - (2 * BAR) / Math.max(1, clientHeight));
    const far = Math.max(high / free, wide / aspect) / 2 / half / 0.92;
    const eye = new Vector3(0.12, 0.1, 1).normalize().multiplyScalar(far).add(middle);
    this.frameBox = null;
    this.fly(eye, middle, instantly);
    this.isFitted = false;
  }

  /** What to fit into the picture, if it isn’t all of her. */
  private frameBox: { middle: number; high: number; wide: number } | null = null;
  private angles: readonly [number, number] = [0.42, 0.1];

  private look(turn: number, tip: number, instantly: boolean): void {
    this.angles = [turn, tip];
    const apart = this.wantedApart;
    const high = this.frameBox?.high ?? this.setting.high + this.setting.moreHigh * apart;
    const wide = this.frameBox?.wide ?? this.setting.wide + this.setting.moreWide * apart;
    const middle = this.frameBox
      ? this.frameBox.middle - 0.9
      : (this.setting.isStaged ? 0.2 : 0.5) * apart;
    const aspect = Math.max(0.2, this.host.clientWidth / Math.max(1, this.host.clientHeight));
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    // A scan that beats has a second bar, above the picture.
    const beats = this.pieces.some(({ mover }) => mover);
    const taken = ((beats ? 1.7 : 1) * BAR) / Math.max(1, this.host.clientHeight);
    const free = Math.max(beats ? 0.5 : 0.6, 1 - taken);
    const far = Math.max(high / 2 / half / free, wide / 2 / half / aspect) + 1.5;
    // The middle of what the bars leave free.
    const lift = beats ? 0.15 * (1 - free) : 1 - free;
    const target = new Vector3(0, middle - (lift * half * far) / Math.cos(tip), 0);
    const eye = new Vector3(
      Math.sin(turn) * Math.cos(tip),
      Math.sin(tip),
      Math.cos(turn) * Math.cos(tip),
    )
      .multiplyScalar(far)
      .add(target);
    this.fly(eye, target, instantly);
    this.isFitted = true;
  }

  /** Looks at one or more parts from where the viewer is. */
  approach(ids: ReadonlySet<string>): void {
    const pieces = this.pieces.filter(({ id }) => ids.has(id));
    const threads = this.fibres?.middleOf(ids);
    if (!pieces.length && !threads) return;
    const to = new Vector3();
    for (const { middle, away } of pieces) to.add(middle).addScaledVector(away, this.wantedApart);
    if (pieces.length) to.divideScalar(pieces.length);
    else to.copy(threads!.middle);
    let reach = pieces.length ? 0 : threads!.reach;
    for (const { mesh, middle } of pieces) {
      const size = (mesh.geometry.boundingSphere?.radius ?? 0) / this.setting.unit / 20;
      reach = Math.max(reach, size + middle.distanceTo(to));
    }
    if (this.setting.isStaged) {
      // A large part is best seen with what lies around it.
      const off = Math.min(0.8, reach / 3.2) * to.length();
      to.setLength(to.length() - off);
      reach += 0.4 * off;
    }
    const way = this.camera.position.clone().sub(this.controls.target).normalize();
    const far = Math.max(
      this.setting.isStaged ? 6.5 : 3.2,
      (1.25 * reach) / Math.sin((this.camera.fov * Math.PI) / 360),
    );
    this.fly(way.multiplyScalar(far).add(to), to, false);
    this.isFitted = false;
    this.events.onTurned();
  }

  turn(right: number, down: number): void {
    this.flight = null;
    const from = this.camera.position.clone().sub(this.controls.target);
    const far = from.length();
    const yaw = Math.atan2(from.x, from.z) - right;
    const tip = Math.max(-1.5, Math.min(1.5, Math.asin(from.y / far) + down));
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(tip), Math.sin(tip), Math.cos(yaw) * Math.cos(tip))
      .multiplyScalar(far)
      .add(this.controls.target);
    this.isFitted = false;
    this.events.onTurned();
    this.schedule();
  }

  zoom(factor: number): void {
    this.flight = null;
    const from = this.camera.position.clone().sub(this.controls.target);
    const far = Math.max(2.5, Math.min(70, from.length() * factor));
    this.camera.position.copy(from.setLength(far).add(this.controls.target));
    this.isFitted = false;
    this.events.onTurned();
    this.schedule();
  }

  private fly(end: Vector3, to: Vector3, instantly: boolean): void {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instantly || still) {
      this.flight = null;
      this.camera.position.copy(end);
      this.controls.target.copy(to);
      this.controls.update();
    } else {
      this.flight = {
        from: this.controls.target.clone(),
        to,
        eye: this.camera.position.clone(),
        end,
        start: performance.now(),
      };
    }
    this.schedule();
  }

  // ── Pictures ─────────────────────────────────────────────────────────────

  schedule(): void {
    if (this.request || this.isGone) return;
    this.request = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.request = 0;
    if (this.isGone) return;
    const passed = Math.min(60, now - this.last);
    this.last = now;
    let isMoving = false;
    if (this.flight) {
      const { from, to, eye, end, start } = this.flight;
      const s = Math.min(1, Math.max(0, now - start) / 650);
      const t = s * s * (3 - 2 * s);
      this.controls.target.lerpVectors(from, to, t);
      this.camera.position.lerpVectors(eye, end, t);
      if (s >= 1) this.flight = null;
      else isMoving = true;
    }
    if (this.controls.update()) isMoving = true;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = still ? 1 : passed / FADE;
    if (this.beat(passed, still)) isMoving = true;
    let isOther = false;
    for (const piece of this.pieces) {
      if (piece.now === piece.wanted) continue;
      piece.now = towards(piece.now, piece.wanted, step);
      isOther = true;
    }
    if (this.glass.value !== this.wantedGlass) {
      this.glass.value = towards(this.glass.value, this.wantedGlass, step);
      isMoving = true;
    }
    if (this.fibres?.isShown) {
      const isRunning = this.isRunning && !still;
      if (this.fibres.move(step, passed, isRunning) || isRunning) isMoving = true;
    }
    if (this.field?.move(step)) isMoving = true;
    if (this.apart !== this.wantedApart) {
      this.apart = still
        ? this.wantedApart
        : this.apart + (this.wantedApart - this.apart) * Math.min(1, passed / 90);
      if (Math.abs(this.apart - this.wantedApart) < 0.002) this.apart = this.wantedApart;
      isOther = true;
    }
    if (isOther) {
      this.place();
      isMoving = true;
    }
    if (this.setting.isStaged && this.pieces.length) {
      this.body.updateMatrixWorld();
      this.wantedFocus = this.aim();
      const off = this.wantedFocus - this.focus;
      // The eye needs a moment to find another distance.
      if (still || !this.focus || Math.abs(off) < 0.01) this.focus = this.wantedFocus;
      else {
        this.focus += off * Math.min(1, passed / 130);
        isMoving = true;
      }
    }
    this.draw();
    this.events.onDrawn?.();
    if (this.pointer) {
      const { x, y } = this.pointer;
      const id = this.whatIsAt(x, y);
      if (id !== this.hovered || id) this.events.onHover((this.hovered = id), x, y);
    }
    if (isMoving) this.schedule();
  };

  /** Puts everything where it belongs now. */
  private place(): void {
    for (const { mesh, away, middle, now, solid } of this.pieces) {
      // Halfway there is as solid as glass gets.
      solid.value = Math.max(0, 2 * now - 1);
      mesh.visible = now > 0.01;
      const { material } = mesh;
      const isThin = now < 0.99;
      if (material.transparent !== isThin) {
        material.transparent = isThin;
        material.depthWrite = !isThin;
        material.needsUpdate = true;
        mesh.castShadow = !isThin;
      }
      material.opacity = now;
      mesh.position.copy(away).multiplyScalar(this.apart);
      // What goes away also moves out a little.
      if (now < 0.1) mesh.position.addScaledVector(middle, 0.6 * (0.1 - now));
    }
  }

  private draw(): void {
    const { camera } = this;
    // The light stays over the viewer's left shoulder.
    const back = camera.position.clone().sub(this.controls.target).normalize();
    const right = new Vector3().crossVectors(camera.up, back).normalize();
    const up = new Vector3().crossVectors(back, right);
    this.lamp.position
      .set(0, 0, 0)
      .addScaledVector(back, 13)
      .addScaledVector(right, -9)
      .addScaledVector(up, 10);
    const wide = 5.2 + 5 * this.apart;
    const { camera: eye } = this.lamp.shadow;
    if (eye.right !== wide) {
      Object.assign(eye, { left: -wide, right: wide, top: wide, bottom: -wide });
      eye.updateProjectionMatrix();
    }
    this.rim.position
      .copy(back)
      .multiplyScalar(-10)
      .addScaledVector(right, 9)
      .addScaledVector(up, 4);
    if (!this.setting.isStaged) return this.renderer.render(this.scene, camera);
    this.light(back, right);
    this.fibres?.prepare(camera, this.renderer.domElement.height, this.controls.target);
    // The slice has to stay readable, so nothing is blurred beside it.
    if (this.isCut || !this.isLensWanted) this.focus = this.wantedFocus;
    this.lens ??= new Lens(this.renderer, window.matchMedia('(pointer: coarse)').matches);
    const blur = this.isCut || !this.isLensWanted ? 0 : 0.012;
    this.lens.draw(
      this.scene,
      camera,
      this.focus,
      (this.setting.sharp ?? 0.55) + 1.2 * this.apart + 0.9 * this.glass.value,
      blur,
      this.glass.value * (this.setting.glow ?? 1),
    );
  }

  /** The lamp hangs still over the table, and comes along only when one walks around it. */
  private light(back: Vector3, right: Vector3): void {
    const { spot, table, apart } = this;
    const flat = new Vector3(back.x, 0, back.z).normalize();
    spot.position.set(0, 11.5, 0).addScaledVector(flat, 4.6).addScaledVector(right, -5.6);
    spot.target.position.set(0, -0.6, 0);
    spot.angle = 0.42 + 0.26 * apart;
    spot.intensity = (560 + 160 * apart) * (1 - (this.setting.dim ?? 0.72) * this.glass.value);
    table.position.y = -3.9 - 2.2 * apart;
    // From below one looks through it.
    table.visible = this.camera.position.y > table.position.y + 0.3;
  }

  /**
   * Where a place in the scan is on the screen, in pixels. In mm from the middle: left, up, front.
   * It goes up by `lift` when all is pulled apart.
   */
  onScreen(place: readonly [number, number, number], lift = 0): { x: number; y: number } {
    const at = new Vector3(...place).divideScalar(this.setting.unit);
    at.y += lift * this.apart;
    const { x, y } = at.project(this.camera);
    const { clientWidth, clientHeight } = this.host;
    return { x: ((x + 1) / 2) * clientWidth, y: ((1 - y) / 2) * clientHeight };
  }

  setWarmth(kelvin: number): void {
    applyWarmth(this, kelvin);
    this.schedule();
  }

  useLens(on: boolean): void {
    this.isLensWanted = on;
    this.schedule();
  }

  /** Where the eye stands and what it looks at, in plain numbers. Nothing if the page chose it. */
  view(): View | null {
    if (this.isFitted) return null;
    // On the way somewhere, what counts is where it leads.
    const eye = this.flight?.end ?? this.camera.position;
    const at = this.flight?.to ?? this.controls.target;
    const from = eye.clone().sub(at);
    const far = Math.max(from.length(), 1e-4);
    const { x, y, z } = at;
    return {
      turn: (Math.atan2(from.x, from.z) * 180) / Math.PI,
      tip: (Math.asin(Math.max(-1, Math.min(1, from.y / far))) * 180) / Math.PI,
      far,
      at: [x, y, z],
    };
  }

  /** Puts the eye back where a link says, without a flight. */
  setView(view: View): void {
    const turn = (view.turn * Math.PI) / 180;
    const tip = (view.tip * Math.PI) / 180;
    const at = new Vector3(...view.at);
    const eye = new Vector3(
      Math.sin(turn) * Math.cos(tip),
      Math.sin(tip),
      Math.cos(turn) * Math.cos(tip),
    )
      .multiplyScalar(view.far)
      .add(at);
    this.fly(eye, at, true);
    this.isFitted = false;
    // Say where it has landed, as turning and zooming do, so the address keeps the view.
    this.events.onTurned();
  }

  /** What to look at: the picked part, or whatever is in the middle of the picture. */
  private aim(): number {
    const eye = this.camera.position;
    const ahead = this.controls.target.clone().sub(eye).normalize();
    if (this.picked) return Math.max(1, this.picked.clone().sub(eye).dot(ahead) - 0.3);
    if (this.rhythm) return this.controls.target.distanceTo(eye) - 1.4;
    if (this.wantedGlass) return this.controls.target.distanceTo(eye) - 1.5;
    this.ray.set(eye, ahead);
    this.ray.firstHitOnly = true;
    const meshes = this.pieces.filter(({ now }) => now > 0.5).map(({ mesh }) => mesh);
    const [hit] = this.ray.intersectObjects(meshes, false);
    // A little behind the nearest fold, so that the sharp part is as wide as it can be.
    const middle = this.controls.target.distanceTo(eye);
    return hit ? Math.min(hit.distance + 0.7, middle + 1) : middle;
  }

  /** A picture of the size asked for, also when nothing is on the screen. */
  image(width: number, height: number): string {
    const size = this.renderer.getSize(new Vector2());
    const ratio = this.renderer.getPixelRatio();
    const aspect = this.camera.aspect;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.draw();
    const url = this.canvas.toDataURL('image/png');
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(size.x, size.y, false);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.draw();
    return url;
  }

  private measure(): void {
    const [w, h] = [Math.max(1, this.host.clientWidth), Math.max(1, this.host.clientHeight)];
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ── What is where ────────────────────────────────────────────────────────

  private readonly ray = new Raycaster();
  private whatIsAt(x: number, y: number): string | null {
    this.follow();
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2),
      this.camera,
    );
    if (this.field?.isShown) {
      const spot = this.field.at(this.ray.ray);
      if (spot !== null) return `spot-${spot}`;
    }
    this.ray.firstHitOnly = !this.isCut;
    // Whoever is seen through can’t be clicked, but what lies behind can.
    const meshes = this.pieces.filter(({ now }) => now > 0.5).map(({ mesh }) => mesh);
    let near = Infinity;
    let found: string | null = null;
    for (const hit of this.ray.intersectObjects(meshes, false)) {
      if (this.isCut && this.plane.distanceToPoint(hit.point) < 0) continue;
      if (hit.distance < near) [near, found] = [hit.distance, hit.object.name];
    }
    if (this.fibres?.isShown) {
      const { x: u, y: v } = new Vector2(
        ((x - box.left) / box.width) * 2 - 1,
        1 - ((y - box.top) / box.height) * 2,
      );
      const thread = this.fibres.at(u, v, this.camera, box.height);
      if (thread && thread.far < near + 0.4) return thread.id;
    }
    if (this.isCut && this.slice.visible) {
      const [hit] = this.ray.intersectObject(this.slice, false);
      const there = hit?.uv && hit.distance < near ? this.partAt?.(hit.uv.x, hit.uv.y) : null;
      if (there) return there.id;
    }
    return found;
  }

  private listen(): void {
    const { signal } = this.listening;
    const { canvas } = this;
    let down: { x: number; y: number } | null = null;
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'touch') return;
        this.pointer = event.buttons ? null : { x: event.clientX, y: event.clientY };
        if (!this.pointer && this.hovered) this.events.onHover((this.hovered = null), 0, 0);
        this.schedule();
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.pointer = null;
        this.events.onHover((this.hovered = null), 0, 0);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerdown',
      (event) => (down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null),
      { signal },
    );
    canvas.addEventListener(
      'pointerup',
      ({ clientX: x, clientY: y }) => {
        if (down && Math.hypot(x - down.x, y - down.y) < SLIP)
          this.events.onClick(this.whatIsAt(x, y));
        down = null;
      },
      { signal },
    );
    canvas.addEventListener(
      'dblclick',
      ({ clientX, clientY }) => this.events.onDoubleClick(this.whatIsAt(clientX, clientY)),
      { signal },
    );
    canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault();
        if (!this.isGone) this.events.onLost();
      },
      { signal },
    );
  }

  dispose(): void {
    this.isGone = true;
    cancelAnimationFrame(this.request);
    this.listening.abort();
    this.watching.disconnect();
    this.controls.dispose();
    for (const { mesh } of this.pieces) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.fibres?.dispose();
    this.lens?.dispose();
    this.table.geometry.dispose();
    this.table.material.dispose();
    this.texture?.dispose();
    this.slice.geometry.dispose();
    this.slice.material.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

/** Of glass one sees the edges, where it is looked at from the side, and little else. */
function asGlass(
  material: MeshStandardMaterial,
  glass: { value: number },
  solid: { value: number },
  { color, much } = { color: '#ccddff', much: 1 },
  grain: Grain | null = null,
  /** How many units of the picture a millimetre is. */
  scale = 1,
): void {
  const tint = { value: new Color(color) };
  const thick = { value: much };
  material.onBeforeCompile = (shader: Parameters<ShaderMaterial['onBeforeCompile']>[0]) => {
    Object.assign(shader.uniforms, { glass, solid, tint, thick });
    if (grain) {
      Object.assign(shader.uniforms, {
        grainAxis: { value: new Vector3(...grain.axis).normalize() },
        grainMiddle: { value: new Vector3(...grain.middle) },
        strands: { value: grain.strands },
        grainScale: { value: scale },
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${GRAIN_VERTEX}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float grainScale;\n${GRAIN}`)
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>\n${GRAIN_NORMAL}`,
        );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float glass, solid, thick;\nuniform vec3 tint;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float rimmed = pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.6);
        float clear = glass * (1.0 - solid);
        diffuseColor.a *= mix(1.0, (0.012 + 0.34 * rimmed) * thick, clear);
        outgoingLight = mix(outgoingLight, mix(diffuseColor.rgb, tint, 0.72) * (0.25 + rimmed), clear);
        #include <opaque_fragment>`,
      );
  };
  // Three.js reuses programs of materials that look alike, and doesn’t see what was added here.
  material.customProgramCacheKey = () => (grain ? 'glass-grain' : 'glass');
}

/** A round table that fades into the dark. */
function tableOf(): Mesh<BufferGeometry, MeshStandardMaterial> {
  const material = new MeshStandardMaterial({
    color: '#4a3a36',
    roughness: 0.62,
    transparent: true,
  });
  material.onBeforeCompile = (shader: Parameters<ShaderMaterial['onBeforeCompile']>[0]) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlat;')
      .replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= 1.0 - smoothstep(4.0, 15.0, length(vFlat));\n#include <opaque_fragment>',
      );
  };
  const table = new Mesh<BufferGeometry, MeshStandardMaterial>(
    new CircleGeometry(15, 72),
    material,
  );
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  table.renderOrder = -1;
  return table;
}

/** A part whose corners can go somewhere else. */
function moverOf(part: Body['parts'][number]): NonNullable<Piece['mover']> {
  const n = part.at.length / 4;
  const rest = new Float32Array(3 * n);
  const ways = new Float32Array(3 * n);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      rest[3 * i + k] = part.at[4 * i + k]!;
      ways[3 * i + k] = part.ways[4 * i + k]! / 127;
    }
  return {
    rest,
    moves: part.moves!,
    corners: part.corners,
    at: new BufferAttribute(rest.slice(), 3).setUsage(DynamicDrawUsage),
    ways: new BufferAttribute(ways, 3).setUsage(DynamicDrawUsage),
    phase: -1,
    isStale: false,
  };
}

const towards = (from: number, to: number, step: number) =>
  Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;
