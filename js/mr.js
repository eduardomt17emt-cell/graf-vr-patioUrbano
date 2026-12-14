// mr.js — REALIDAD MIXTA (passthrough del Meta Quest 3). Es un modo aparte: las arenas de la práctica no cambian.
// Al entrar con el botón REALIDAD MIXTA se ve tu cuarto real: se ocultan el escenario, el cielo, la niebla y la lluvia,
// las paredes invisibles dejan de estorbar y los enemigos salen de 6 portales que flotan en un círculo de 6 m a tu
// alrededor. Te mueves caminando de verdad (sin palanca, giro ni esquiva, para que los hologramas no se despeguen
// del cuarto). Un plano invisible recibe las sombras para que los enemigos "pisen" tu piso.
import * as THREE from 'three';
import { CFG } from './config.js';

const RING_R = 6;

export class MixedReality {
  constructor(G) { this.G = G; this.on = false; this.saved = null; this.portals = null; this.catcher = null; }

  build() {
    const G = this.G, gates = G.world.gates;
    this.portals = new THREE.Group(); this.portals.name = 'portales_rm';
    const ringGeo = new THREE.TorusGeometry(1.05, 0.06, 8, 40), discGeo = new THREE.CircleGeometry(1.0, 40);
    this.items = gates.map(() => {
      const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.9, 1), toneMapped: false, fog: false });
      const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.35, 0.6), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, ringMat), disc = new THREE.Mesh(discGeo, discMat); g.add(ring, disc); this.portals.add(g); return { g, ringMat, discMat };
    });
    this.catcher = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
    this.catcher.position.y = 0.002; this.catcher.receiveShadow = true; this.catcher.name = 'sombras_rm';
    this.portals.visible = false; this.catcher.visible = false; G.scene.add(this.portals, this.catcher);
  }

  set(on) {
    const G = this.G, W = G.world, R = G.renderer; on = !!on; if (on === this.on) return; this.on = on; G.mr = on; W.mr = on;
    if (!this.portals) this.build();
    if (on) {
      this.saved = { bg: G.scene.background, clear: R.getClearColor ? R.getClearColor(new THREE.Color()) : null, alpha: R.getClearAlpha ? R.getClearAlpha() : 1, gates: W.gates.map((g) => ({ x: g.x, z: g.z, outX: g.outX, outZ: g.outZ })) };
      G.scene.background = null; if (R.setClearColor) R.setClearColor(0x000000, 0);   // fondo transparente: el visor pone tu cuarto detrás
      // portales en un círculo alrededor de donde empiezas
      const [cx, cz] = CFG.START;
      W.gates.forEach((g, i) => {
        const a = Math.atan2(g.outZ - cz, g.outX - cx), ox = cx + Math.cos(a) * RING_R, oz = cz + Math.sin(a) * RING_R;
        g.outX = ox; g.outZ = oz; g.x = cx + Math.cos(a) * (RING_R - 1.4); g.z = cz + Math.sin(a) * (RING_R - 1.4);
        const it = this.items[i]; it.g.position.set(ox, 1.35, oz); it.g.rotation.set(0, -a + Math.PI / 2, 0);
      });
    } else if (this.saved) {
      G.scene.background = this.saved.bg; if (R.setClearColor && this.saved.clear) R.setClearColor(this.saved.clear, this.saved.alpha);
      W.gates.forEach((g, i) => Object.assign(g, this.saved.gates[i]));
    }
    W.group.visible = !on; if (W.sky && W.sky.mesh) W.sky.mesh.visible = !on;
    if (G.destruct && G.destruct.husk) G.destruct.husk.visible = !on; if (G.physics && G.physics.moverMesh) G.physics.moverMesh.visible = !on;
    this.portals.visible = on; this.catcher.visible = on;
    if (G.physics && G.physics.setMR) G.physics.setMR(on);
  }

  update(rdt) {
    if (!this.on) return; const G = this.G, t = G.rtime;
    G.world.gates.forEach((g, i) => { const it = this.items[i], f = Math.min(1, g.flash || 0), p = 0.5 + 0.5 * Math.sin(t * 2.2 + i); it.ringMat.color.setRGB(0.3 + 0.7 * f, 0.75 + 0.25 * f, 1); it.discMat.opacity = 0.18 + 0.12 * p + 0.5 * f; it.g.scale.setScalar(1 + 0.12 * f); });
    if (G.scene.fog) G.scene.fog.density = 0;
  }
}
