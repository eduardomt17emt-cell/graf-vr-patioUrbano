// Se empaqueta con esbuild en la revisión automática: instala un Quest 3 simulado (IWER, de Meta) antes de que cargue el juego.
import { XRDevice, metaQuest3 } from 'iwer';
const d = new XRDevice(metaQuest3);
d.installRuntime();
window.__xrDevice = d;
