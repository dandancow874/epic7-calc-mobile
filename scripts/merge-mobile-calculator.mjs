// Keep Android's card and sheet layout, but take both CombatPanel calls and
// calculation logic from the upstream workspace. Fail closed on layout changes.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [, , source, target, output = target] = process.argv;
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const mobile = read(target);
let shared = read(source);
const region = (text, start, end) => {
  const i = text.indexOf(start);
  const j = text.indexOf(end, i + 1);
  assert(i >= 0 && j > i, 'Missing calculator anchor ' + start);
  return text.slice(i, j);
};
const layout = text => region(text, '<section className="duel-grid mobile-duel-grid">', '<DamageTable');
const panel = /<CombatPanel\s+side="(?:attacker|defender)"[\s\S]*?\n +\/>/g;
const calls = layout(shared).match(panel);
assert.equal(calls?.length, 2);
let index = 0;
const next = layout(mobile).replace(panel, match => {
  const call = calls[index++];
  assert.equal(call.match(/side="(\w+)"/)[1], match.match(/side="(\w+)"/)[1]);
  return call;
});
assert.equal(index, 2);
shared = shared.replace(layout(shared), () => next);
const mode = text => region(text, '  useEffect(() => setModeState(requestedMode)', '  const setMode =');
shared = shared.replace(mode(shared), () => mode(mobile));
const statEditor = text => region(text, 'function StatField(', 'function AllyMaxHPIncreaseInput(');
shared = shared.replace(statEditor(shared), () => statEditor(mobile));
const level = region(shared, '<NumberDraftInput\n                        className="level-input"', '</span>');
shared = shared.replace(level, '');
// Manual defense values remain visible when a mobile profile has no artifact.
for (const key of ['damageReduction','damageTransfer']) {
  shared = shared.replace(key + ': effects.' + key + ',', key + ': current.useBuildPreset === false && !current.defenderArtifactCode ? current.' + key + ' : effects.' + key + ',');
}
shared = shared.replace('              defenderArtifactCode: code,', '              ...(current.defenderArtifactCode && !code ? { damageReduction: 0, damageTransfer: 0 } : {}),\n              defenderArtifactCode: code,');
const marker = '// Android-only presentation.';
assert(mobile.includes(marker) && !shared.includes(marker));
writeFileSync(output, shared.trimEnd() + '\n\n' + mobile.slice(mobile.indexOf(marker)));
