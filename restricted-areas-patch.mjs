#!/usr/bin/env node
// Patch fuer signalk-restricted-areas 1.1.0: schreibt in die Alarm-Meldung, was fuer wen gilt.
//   node restricted-areas-patch.mjs            Regeln in jeder Meldung
//   node restricted-areas-patch.mjs --quiet    zusaetzlich: kein Alarm fuer Zonen ohne
//                                              eingestuftes Verbot der gewaehlten Aktivitaeten
//   node restricted-areas-patch.mjs --undo     Original wiederherstellen
// Anderer Signal-K-Ordner: SIGNALK_NODE_CONFIG_DIR=/pfad node restricted-areas-patch.mjs
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const base = process.env.SIGNALK_NODE_CONFIG_DIR ?? join(homedir(), '.signalk');
const dir = join(base, 'node_modules', 'signalk-restricted-areas');
const file = join(dir, 'plugin', 'geofence.js');
const backup = file + '.orig';
const fail = (m) => { console.error(m); process.exit(1); };

if (!existsSync(file)) fail(`Plugin nicht gefunden: ${file}`);
if (process.argv.includes('--undo')) {
  if (!existsSync(backup)) fail('Kein Backup vorhanden.');
  copyFileSync(backup, file);
  console.log('Original wiederhergestellt. Signal K neu starten.');
  process.exit(0);
}
const version = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version;
if (version !== '1.1.0') fail(`Version ${version} installiert, der Patch ist nur fuer 1.1.0.`);

const current = readFileSync(file, 'utf8');
const patched = current.includes('ruleText(');
if (patched && !existsSync(backup)) fail('Schon gepatcht, aber kein Backup vorhanden.');
let src = patched ? readFileSync(backup, 'utf8') : current;

const swap = (from, to) => {
  if (src.split(from).length !== 2) fail('Code sieht anders aus als erwartet, nichts geaendert.');
  src = src.replace(from, () => to);
};
swap(
  "return phrases.length > 0 ? phrases.join(', ') : 'restricted area';\n}",
  String.raw`return [codedRules(zone), ruleText(zone)].filter(Boolean).join(' || ');
}
/** Eingestufte Regeln aus dem Datensatz, nach Gruppe sortiert. */
function codedRules(zone) {
    const LEVEL = { prohibited: 'VERBOTEN', restricted: 'eingeschränkt', allowed: 'erlaubt' };
    const r = zone.restrictions;
    const groups = [
        ['Alle Boote', { entry: 'Einfahrt', anchoring: 'Ankern', mooring: 'Festmachen', speed: 'Tempo', discharge: 'Einleiten' }],
        ['Angler', { fishingRecreational: 'Angeln' }],
        ['Berufsfischer', { fishingCommercial: 'Fischen' }],
        ['Kleinfischer', { fishingArtisanal: 'Fischen' }],
        ['Taucher', { diving: 'Tauchen', removalOfArtifacts: 'Funde mitnehmen' }],
        ['Baggerarbeiten', { dredging: 'Baggern' }]
    ];
    const out = [];
    for (const [who, acts] of groups) {
        const hits = Object.entries(acts).filter(([a]) => LEVEL[r[a]]).map(([a, l]) => l + ' ' + LEVEL[r[a]]);
        if (who === 'Alle Boote') {
            const open = ['entry', 'anchoring'].filter((a) => !LEVEL[r[a]]).map((a) => acts[a]);
            if (open.length > 0) hits.push(open.join('/') + ' keine Angabe');
        }
        if (hits.length > 0) out.push(who + ': ' + hits.join(', '));
    }
    const fishers = ['fishingRecreational', 'fishingCommercial', 'fishingArtisanal'];
    if (LEVEL[r.fishing] && !fishers.some((a) => LEVEL[r[a]])) out.push('Fischerei: ' + LEVEL[r.fishing]);
    return out.join(' | ');
}
/** Stichwort -> Gruppe. Nur eine Lesehilfe: der Originaltext bleibt vollstaendig dahinter stehen. */
const WHO = [
    ['Rennboote', /\b(competitions?|races?|racing|regattas?)\b/i],
    ['Jetski/Wasserski', /jet.?ski|aquascooter|water.?ski|personal watercraft/i],
    ['Freizeitboote', /pleasure (vessel|boat|craft)|recreational (vessel|boat|craft|navigation)/i],
    ['Berufsfischer', /commercial fish|professional fish|trawl|purse seine|dredges/i],
    ['Angler', /spear.?fish|recreational (sea |underwater )?fish|sport.?fish|angling/i],
    ['Taucher', /\b(scuba|diving|divers?)\b/i],
    ['Schwimmer', /\b(swimming|swimmers?|bathing)\b/i],
    ['Fischerei', /\bfishing\b/i],
    ['Boote', /\b(anchor\w*|moor\w*|navigation|navigate|boats?|vessels?|ships?|transit|sailing|motorized)\b/i],
    ['Alle', /\b(mammals?|cetaceans?|dolphins?|whales?)\b/i]
];
/** Regeltext ohne den einleitenden Zweck-Absatz, je Satz mit [Gruppe] markiert. */
function ruleText(zone) {
    const parts = (zone.summary ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1 && /^(to\s|the purpose)/i.test(parts[0])) parts.shift();
    const text = parts.join(' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
    let last = '';
    const tagged = text.split(/(?<=[.;:])\s+(?=[A-Z]|\d+[.)]\s|[a-z]\)\s)/).map((s) => {
        if (/^(\d+|[a-z])[.)]$/.test(s)) return s;
        const who = s.endsWith(':') ? '' : WHO.filter(([, re]) => re.test(s)).map(([w]) => w)
            .filter((w, _, all) => !(w === 'Fischerei' && all.some((x) => x === 'Angler' || x === 'Berufsfischer'))
                && !(w === 'Boote' && all.length > 1)
                && !(w === 'Alle' && all.length > 1)).join('+') || (last && !s.endsWith(':') ? 'Allgemein' : '');
        const prefix = who && who !== last ? '[' + who + '] ' : '';
        last = who;
        return prefix + s;
    }).join(' ');
    return tagged.length > 1000 ? tagged.slice(0, 985) + '... (gekürzt)' : tagged;
}`
);
if (process.argv.includes('--quiet')) {
  const skip = "\n        if (zoneSeverity(zone, this.config.alertOn) === 'info')\n            return;";
  for (const fn of ['enterInside', 'enterApproaching'])
    swap(`    ${fn}(siteId, zone) {`, `    ${fn}(siteId, zone) {${skip}`);
}
if (!patched) copyFileSync(file, backup);
writeFileSync(file, src);
console.log('Gepatcht. Signal K neu starten.');
