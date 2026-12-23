// Busca código que quedó "tragado" por un comentario: al agregar una nota con // a mitad de una línea,
// todo lo que sigue a la derecha deja de ejecutarse aunque parezca código (pasó con el sonido al terminar
// una oleada y con un ajuste del laboratorio). Falla si el texto de un comentario termina como instrucción.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const files = ['main.js', 'sw.js', ...readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f)];
// quita textos entre comillas y expresiones regulares para no confundir "//" dentro de ellos
const strip = (l) => l.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''").replace(/\/(?![/*])(?:\\.|[^/\\\n])+\/[gimsuy]*(?=[\s.,;)\]])/g, '/r/');
// una llamada  algo.metodo(...);  o una asignación  a.b = c;  al final del comentario
const CODE = /(?:\b[A-Za-z_$][\w$]*(?:\.[\w$]+)+\s*\([^]*\)|\b[A-Za-z_$][\w$]*(?:\.[\w$]+|\[[^\]]+\])+\s*=\s*[^=][^]*)\s*;\s*$/;
// 5.4: código en MEDIO del comentario (p. ej. «// nota if (!x) return null;   // otra nota»): instrucciones típicas seguidas de ;
const MID = /(?:\bif \([^)]*\)\s*(?:return|continue|break|\{)|\breturn (?:null|false|true|0|-?1)?\s*;|\bconst [A-Za-z_$][\w$]* = [^;]{1,80};|\bthis\.[\w$]+ = [^;]{1,60};\s+[A-Za-z])/;
let bad = 0;
for (const f of files) {
  readFileSync(join(root, f), 'utf8').split('\n').forEach((line, i) => {
    const t = strip(line), k = t.indexOf('//');
    if (k < 0) return;
    const c = t.slice(k + 2).trim();
    if (CODE.test(c) || MID.test(c)) { bad++; console.log(`${f}:${i + 1}: parece código dentro de un comentario → ${line.slice(line.indexOf('//')).trim().slice(0, 160)}`); }
  });
}
if (bad) { console.log(`\n${bad} línea(s): mueve el comentario al final de la línea (después del último ;).`); process.exit(1); }
console.log('comentarios: ningún código tragado (' + files.length + ' archivos)');
