#!/usr/bin/env node
/**
 * install.mjs — copy this harness into another project, without overwriting that project's files.
 *
 *   node install.mjs /path/to/your/project [--autonomous off] [--no-auto-assign] [--no-adapt-scopes] [--codex-hooks | --no-codex-hooks] [--codex-on-failure | --guard-on-failure block|continue] [--verbose]
 *     no skills are installed: bring your own (.agents/skills/ or .claude/skills/) and link them with  node .harness/team.mjs link-skill
 *   node install.mjs --reset [/path/to/your/project] [--autonomous off]   (clean a "Use this template" copy)
 *
 * - .harness/ is copied (your existing memory, inbox and logs are kept if already there).
 * - AGENTS.md / CLAUDE.md / GEMINI.md / copilot / cursor / windsurf files: created if missing;
 *   if they exist, a short "harness" section is appended once (never replaced).
 * - .vscode/tasks.json: created if missing; if it exists, the Harness tasks are merged in
 *   (if it cannot be parsed, e.g. it has comments, they go to .vscode/tasks.harness.json instead).
 * - .claude/: untouched template commands/agents refreshed on upgrade (custom edits stay), settings.json merged (your rules stay, nothing is loosened).
 * - Your own charter, backlog, customized team/roles/skills and memory are preserved (untouched template roles/team/starter stubs upgrade cleanly with new design & review steps). Re-running is safe.
 * - Local runtime files (live feed, state, logs) are never copied from this template.
 */

import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ARGS = process.argv.slice(2);
const VERBOSE = ARGS.includes('--verbose');
const RESET = ARGS.includes('--reset');
const positional = ARGS.filter((a, i) => !a.startsWith('--') && !['--autonomous', '--codex-on-failure', '--guard-on-failure'].includes(ARGS[i - 1]));
const target = (positional[0] || (RESET ? '.' : '')) && path.resolve(positional[0] || '.');
if (!target) { console.error('Usage: node install.mjs /path/to/your/project [--autonomous off]\n       node install.mjs --reset [/path/to/your/project] [--autonomous off]'); process.exit(1); }
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) { console.error(`Not a folder: ${target}`); process.exit(1); }
if (!RESET && path.resolve(target) === path.resolve(SRC)) { console.error('Target is this template itself. (To clear its owner settings, use --reset.)'); process.exit(1); }
// Any copy of the template (a clone, a worktree, the lab) is never a target either, whichever installer copy runs
// (e.g. the one npx downloads): installing there would add a project's MANIFEST, deny rules and pointer sections to
// the template's own files.
{
  const isTemplateCopy = fs.existsSync(path.join(target, 'install.mjs')) && fs.existsSync(path.join(target, 'docs', 'MAINTAINING.md'))
    && /"name":\s*"agentic-harness"/.test((() => { try { return fs.readFileSync(path.join(target, 'package.json'), 'utf8'); } catch { return ''; } })());
  if (!RESET && isTemplateCopy) { console.error(`Target is a copy of the harness template (${target}), not a project. Nothing was installed. (To clear owner settings in a template copy, use --reset.)`); process.exit(1); }
}

const report = [];
// Runtime + personal history never travels to another project.
// approvals.json is per person (which AI tools THEY allowed): copying it would silently allow the template owner's tools.
// MANIFEST.json is written fresh for each install below.
const RUNTIME = new Set(['update-check.json', 'state.json', 'telemetry.log', 'daemon.pid', 'engine-probe.json', 'auto-lessons.md', 'live.log', 'auto-state.json', 'approvals.json', 'MANIFEST.json']);
// The target project's own data wins: memory, config, charter, backlog, roles, skills, team.
// A new project gets a blank profile, never the profile of whoever owns this template copy.
const PROFILE_TEMPLATE = `# Project profile

This file describes the PROJECT for every AI (the editor chat AND the harness workers). It is shared (committed), so
it holds nothing personal. Replace each "(fill me)", or tell your editor AI: "Read AGENTS.md and fill in the project
profile".

Your own name, language, answer style and hats (po, ba, ux, dev, qa) go in .harness/memory/me.md, which is
git-ignored and yours only: node .harness/memory.mjs me set --name "…" --language "…" --hats "dev"
(your AI asks you the first time). To let teammates see your name and hats: node .harness/memory.mjs me share

- What this project is: (fill me)
- Who it is for: (fill me)
- Things the AI must always ask before doing: (fill me — e.g. "deleting files, pushing to GitHub, paying for anything")
- House rules for every answer (optional): (fill me — e.g. "cite file:line for every claim")
`;
// A new project starts with no taught rules, never the rules of whoever owns this template copy.
const LESSONS_TEMPLATE = `# Lessons the user taught

Rules here are read by every AI (editor chats, terminal CLIs, cloud sessions) and
injected into every harness worker prompt.
Add permanent rule (git-tracked):         node .harness/memory.mjs remember "..."
Save local/technical lesson (git-ignored): node .harness/memory.mjs learn "..."
Remove rule:                               node .harness/memory.mjs forget L3
`;
// The Markdown workflow files (.harness/plan.mjs) describe the work in THIS folder: never copied, never overwritten.
const OWNER_WORK_FILES = ['PLAN.md', 'ROADMAP.md', 'HANDOFF.md'];
const OBJECTIVES_PLACEHOLDER = '- Project objectives: (describe your product goals here to customize for your own app)';
// Skills that describe how to work ON this template (install.mjs, its tests, its engine profiles). They stay in this repo:
// an installed project's .claude/skills/ holds that project's own skills, and these would inject unrelated rules into other workers.
const TEMPLATE_ONLY = ['.harness/skills/template-leak-check', '.harness/skills/engine-profile-checks'];
const sha256Norm = (text, trimEnd = false) => {
  const s = String(text || '').replace(/\r\n?/g, '\n');
  return crypto.createHash('sha256').update(trimEnd ? s.trimEnd() : s).digest('hex');
};
// SHA-256 digests (LF-normalized, exact or trimEnd) of historical template stock files so upgrades refresh untouched
// template commands, agents, roles, starter-stub spec-writer, and team configs while keeping any file the user edited.
const OLD_STOCK_SHA = {
  '.claude/commands/harness.md': [
    '558406ed72338a9faf4d223393609789b3e991c62837c801a5d7313ed2c75e8b' // 1.0.75 (last version before MANIFEST stock)
  ],
  '.claude/commands/harness/tick.md': [
    '51f85b6bf83209df1ab28934f017d5da8c9a2e17d862699d245d75eef6b2ac89' // 1.0.75 (last version before MANIFEST stock)
  ],
  '.claude/commands/harness/team.md': [
    '64ed04321222842af5b406162bff0ea71f70f909440dac2c8e43ebe2e12d0305' // 1.0.75 (last version before MANIFEST stock)
  ],
  '.claude/commands/harness/doctor.md': [
    '8d35dbab3c39382872632e3dff609a2ec1f9986dbeb1b60094b4292fdf36b2c3' // 1.0.75 (last version before MANIFEST stock)
  ],
  '.claude/commands/harness/simple.md': [
    'cb2bba29ee5e87fabe19cdb8c338c0e05241eecbd75460648d44df7322e64baa', // 1.0.75 (last version before MANIFEST stock)
    '12b42dfe47591fb4fbd33c13efc09283fcb40b6a19238f8fedfd7eae5f3d0ae4',
    '8925f87215273f30ba95c4267a3ac08e0b7d20f6b30e2d824c4767c1c6533071' // before 1.0.76 (released)
  ],
  '.harness/roles/po-architect.json': [
    '5f7043053df3dc0f7e8ed09dbb1e2fc2bef7efae5a175c2de875658605ca676a' // 1.0.53
  ],
  '.claude/commands/harness/hunt.md': [
    '7749bbfb78ed1b54d89d3265b173ad9d45de362cd9fbb6905b24cdcd9990dd9e', // 1.0.75 (last version before MANIFEST stock)
    '11a8491cea86e72794e9b79d12990c714029d8ea334deaf037beb7589e862a16' // 1.0.53
  ],
  '.claude/commands/harness/auto.md': [
    '3b6852028fb0ee44fcbdfaeaafa244ec11f76399c57c6dd01dedce97b539262b', // 1.0.75 (last version before MANIFEST stock)
    '19b4b2f1d90f7e6ee47503c4f2dc95ebb3cf2206dbd482c2cf053c4270a5ca7e',
    '1be2268cc11063f942eafc26e00a9fa773c28009191829503acf6bfc9ec76573',
    '8c325913846a044e09e68009c1488c9e4f05bd89c9ac71ff1daf84f412729256',
    '3f32c962583b2f59d45c29e751818aa8c1303debf527d5429b7f1020e3a6775e',
    '4dab7140e989011db502380e2da0f1ae3a64b3bfc6924093146cda561e0c9854' // 1.0.53
  ],
  '.claude/commands/harness/feature.md': [
    'a19271acd5a69ff6f66d344cf4fe5ffa7f87560ce355e7fe6d5c3640513ef05f', // 1.0.75 (last version before MANIFEST stock)
    'd1cf928ce5c83102d1461d2a2f570dd3336d7772f0f2c92a08dc28dec886287a',
    'e2179afc046732fa3b3835f84369a2ab9c48eba3681e64e2e308b4ab2de3a67b',
    'cb6854f1e5d12326bda186771ac1642ab7a5bcc853cb62be531a87261725db3b' // 1.0.53
  ],
  '.claude/commands/harness/run.md': [
    'd0067aed9b5b78ae99aaf5c7302177de23dacb609c9317c6143f1b6510b409d9', // 1.0.75 (last version before MANIFEST stock)
    '07dbee47b8f0957bd1d95329f36014750452a4897ed43598f71f34fef52f2d59', // before 1.0.76 (released)
    'a0fb1b3580304bb4eb24bfd33dcde6de5e207f2c8c60b1251fd9459d885144fa', // before 1.0.76 (released)
    'b0a01b5757155531e51621c2d021d026fac416ad13c3ecf94a68aec257acddb9', // before 1.0.76 (released)
    'f4614baadf54996495d5ac317c1815d8ed5cb4e1fa3bd605bbfd839841af3370', // before 1.0.76 (released)
    '91e4348f14b366adfd2f8af15d3424e91009b7c0773eb6e596b4339379a34e25',
    '11a112248a02bc6d5f409f7d11dbd8dff96ed8edf24c45f94969f3692a31868f',
    '92376ff17b4d48b6065cff8e5e847241e9c3958a0f0a7521048ff495d384af27',
    '399c56a544b98e13e5e8eca9311d38a68c42a84da99fb74f62d6433d0cb10ae4',
    '66ba9a556b63e2e82949ab1158dff027485300d55a05b9170cedb44368f1509c',
    '7675d08f060b3e9439fc1d5f297491276ea267cb48d80248a468fe50e4eae174',
    'bdf8b7fa56540ceb979c9f6e07d34217ab067c8d3f7dfcbce6976673482f27a6',
    '2ab214e55c5c20d7729f7a9610caba41557686a22d007b326f7c5a91b1ba99c1',
    '4d701735192da92de932d51f0bfafdaa0ffe49b6e636e15b66853fa1f02b6008',
    '416c804a99754d4725da792e63c34867c757b01ec5f526470fbcf628b5622e0c',
    'ade0fe4f0ab99f211cf88f412e7dcbb54233f015802d662f35020f76155e15b9',
    '944501f9f386ac22a6bfdea4c4282fddec3357a1ebb7a0f0f8bc001b9ccb7bde',
    '9f3d69e96b11940239da3441df91178d6f3907f312abbecc883d2fe6b40fe84e',
    '84da97d24250cce575f21f0544e916695553f6e865ea44ba3c334a2f1bc8db71',
    'cc447d5041ff391f3858afbeaa67f5cab205f7bb2521126872237e1cce01574c',
    'e7d6255e861839e26a9749495658b33ea24c9fdedd0742b128bd45d5385ecbb1',
    '8032b3947b41b03a6d9b80462e9051b5e888657caeb7f0ba47fa15ede37c3d9f',
    '82e947b585e0ae43e048f166179ff94458c6e93e14bc86ccc3d6a56c4d5d3a93',
    '27e4deba6a58df2eca35501f7391b1186ae1be355a7f61861726eb4aa58520dc',
    'e6b52d22126dedc6ae93b3c0f3ed347b2e15e8386a9587473b38a7c500064ae8',
    '8f0a5db401a58b9dc9a096d8d1d42da457cf844483b3516f82187421fad1eb93',
    '6d16e6a17d7f002d9b987f7c842ac6ab30298f0b760e013ea57c85fdf5bea320',
    'c1ca0ffca13f768b565d8d301bd6611b9b386cfef3280afcfa4f19acacd2b871' // 1.0.53
  ],
  '.claude/commands/harness/sessions.md': [
    'abfdf4ec6923306c4e45bbfd1e4bc0a7eee3b28cb99aa887ff13196d632962a5', // 1.0.75 (last version before MANIFEST stock)
    'cd5efa9437aece54154318230068435d9538b00b892d9475c217a269e54a355e',
    '98c49432ea7c4cfa9ea0c2dbf9e384aa2cb4b31e793f261d73dc7c6d49806ab3',
    '79540a01e717c84071ed8a808d98f99c3010fbce010cc74859a04bb5a010c82d',
    'eee2f14e541f1c6995b389c4a3bd2f250aabfb3e9bc2b7255e9b29c9fbb84a74'
  ],
  '.claude/commands/harness/status.md': [
    '11ec76c44927dab8588ee958d7f0ff30458b65ae25b6a5d4f6005d021bade39b', // 1.0.75 (last version before MANIFEST stock)
    '5e865ff3bd1b7b5ba8c97c3f942a8bc26e1ab150042e43938c7969f7cceb785d',
    'bcd159d75d4128f8be9ad6de20a9bd858eb792aa3170af58e797c2546cdee6d0'
  ],
  '.claude/commands/harness/teach.md': [
    'aa28a003e652b14df8a187bf738e59482ed15231deb8d0e7b1268153d5562303', // 1.0.75 (last version before MANIFEST stock)
    'a81b898b133eb87481618f4df3736a2abc9ca8e246b18e7f8fa129add2518668',
    'b4a0af7f0b8ed456953246ef47344ad8b6971dd578055566265f400e859abed2',
    '86e335b5580db76378eebaad838cf1e62273e2a393ca20287cb5aee3e9de8615',
    '53c85a04697ba7b352d3076e73fb60a45ffa0d04625973a1117d3c239dc1af2c'
  ],
  '.claude/agents/lead-ba.md': [
    'b21b5ff9b8f9746889cba32c8ee83a9bdc56dc75449d05d5a24b6db43b42a172',
    '3663767769dba2fb94a3c97f5c2c6e6805cf64778e2f4edb87994b0925c0ec8a'
  ],
  '.claude/agents/lead-dev.md': [
    'aaaa6a9864d24f5748927b6d97d4ee546399dfafedbb192465c7e22b447f7b55',
    'ee80d6682bb1fe6acd279a62e944d6c01249f57b1424ae146d13e4477ab6e896',
    '92d619cceafc46325d178a1d3bbe28744560383f8520e24027754e31bd8523e6',
    'bd349c5ecef47851e2852749e5d92ad4ad515a765853885872a3893607144673',
    'e9a10db9d17d4a1603765fc12fbcb7a40e858c48562a2b42943435ed5008e0af',
    '816632b5d508780bf3504cc2f2067ff965ab35f1f163f21e1c5d87a8f11839de'
  ],
  '.claude/agents/lead-qa.md': [
    'aac238a0a85cfc1cc19f53021e9a65d0a89cb5ffb39c893f67b00551ef3c0f44',
    '9f3ae5a228f346f631ad54f975bc6f82cb3a7db850f98cfbf0fcb62d223ba50a',
    '35ca0af7651ba2fdf0cd9513eb562e9c5d9a4a2f92be3278a2fe31a3eaff39a9',
    '592d9bf4c80fcd58850da1f91b80aaef357ceb751b8ed104815e385b3289b945',
    '796117ecc05d4467f1a3823ac6db63d57a5fe3faf8161c032d1addff0765a980',
    '77f225558ae3c94fcf9e5e7ad86453599cbf8e6c8c489f77dc5299ca488e9017',
    '8d36641a084773413e88d4ba8affd6d5400577b021792e0eedee411da7f1eca6',
    'e2842d41348deee21997389b74436af2f134bd694ab5232091b51b08dbc7148e'
  ],
  '.claude/agents/lead-ux.md': [
    '9b336d8b1afcc9ca60167d81eb19cf20816d87a801e984f523b460301f2eee33',
    '666e094bcbe5d981c34d569f1a63d4bd4eb4d347c05754aa33af0fae5e4668d2'
  ],
  '.claude/agents/reviewer.md': [
    'b67f1cc0c31c75dd83e5e6cedfacf4840d8dc6dcf811719a3fcb216591f1016d',
    '1778f220be9e254a790d98e23ffdc116fc6cd8c31eeea0ca8e4bdd5ca9608cfb',
    '95a056fae4bc811c73007a09f4e53fe9d6b3416d2588648ddcbe2f823b4cb937',
    'cb21d079c7b81f96011c1ee3d27fdd133cb61fb81b53d7ffdb146e181fdeddfc',
    '5cc7e8260253dcf739fb722f2698f1340e2a495073711e00157774608d2fccd9',
    'e6a7d7053d760b13a35ca68297aea477552e4e468def0b860b0a310722b810a0'
  ],
  '.claude/agents/security.md': [
    'b4c8647b93d87964a8f140ea8082375a361a3d28fcaceac31161b69cb6810d42',
    'd47754a480dba001494ad0bb77fe342dc8c2d14ef0314b06c276180a4c678efd'
  ],
  '.harness/roles/ba-analyst.json': [
    '13fda9506d6739e933cbb426970669af1263f049138b8cc539f7c83e6406eaf5',
    '7d16fbaa7f8ff2f4420da84d0acd3254993feb30bf835f4865e4880826e8ccae'
  ],
  '.harness/roles/dev-engineer.json': [
    '0262007148639c61dce183d921811b3910798efcf2eb5140baa231863b28159c',
    'f954b1d86bec6ebce3ab2c40e3ceacd568ee98dd9ccc6b29dc02a8a6c2e56c47',
    '1a5ee19adeddcd1006213d0e27408cde7e6e11a62308a92c156353f053d4d8f9',
    '46ab6ec32bdf202387065652ec022b1199e014ba07afb7ecb52c8d3127d5f191'
  ],
  '.harness/roles/qa-auditor.json': [
    'a41bc3cdd45161631e260acc52f46a7c37ec870e406033b0800f9d18c814c24e',
    '14b7fedc8e0176776c2fc664fe4604ba044833744651eb8b95442497cc35cd58',
    'eeb82c4c46ab29f34b336e4d2d51c76a79426387c420b113c54acb05ab43dd7c',
    'a6558f3983131943a2dfbbfbeca0e189667fe0b2639edbbae72d91f5e363489e'
  ],
  '.harness/roles/reviewer.json': [
    '589ac493de46acba64c1a03aacb476b1e88e0dc23f96f700d4bd8a321f2774b0',
    '86b1d503b62ab35d9c5dd1cb84cb6562e67ba1ab8ebaf47de2af4f76adbac799',
    '7aea8a77c0927faeef8ace6a4d9c0b2bf714cfabc8f9623b13d0fdde942127ba',
    '945fa5f236cf802f5bb7b9f223c6d00c77fabe79c52c749a6a06384190cfe741',
    '26a94e71bb92210f033751a38af202c5c1d1cf939c7b851914d3f97552836f6f',
    '0c8a3668c4e409bbf064e407fbdeeab033600218de5f37ec1a5483740b384a9f'
  ],
  '.harness/roles/security.json': [
    '54cc5270ffe639e73508f8ced3f14942077273ebebe32bedd0d52061298a5b4e',
    'fcae2f6c16d0c46260d1e9195bc32f8dd7c88a6d848a45c29411c2deca481fae'
  ],
  '.harness/roles/ux-designer.json': [
    'c14d7be4d4e686f8ff3619b8c8f285a4e7c226f045b5381c85aca53b2e3ce88c',
    '5d33acb9dff10f721e441d49b757adc9b10e7468f849f073e2230315258f78d7',
    '0a642d0497663af6fc6e18bb34a46bf11b273a8e2f3696f3fe14747cddff755c',
    'ba4cf22872dff3ca5e88903d9afe2f5b5636d9333761f4ab7a98b48711c3a08e'
  ],
  '.harness/skills/brand-craft/SKILL.md': [
    'efc60b3ed5f0040788c644bb0ebc924aebcdd3478ee0b72052062dd064926275',
    'd08ee6b32761dbae79812481fb63a2c397b99e254a7b46827d3a3743c129dc98'
  ],
  '.harness/skills/spec-writer/SKILL.md': [
    '90b9bddfc8cff8b02c4ab6f78d1abb750c1ba8963e14d1b0c8e58cbff57026e7',
    'f14d673bad4efe2ef816f55dd6f894a06603d7805eeec73dde88aa902ff6ca21',
    '00af0aa3e40020c29a2fffe323b8b90046aac84d7c3ad996a78247e82a989812',
    '7fb11973a154c1caa78e5451d023eeb203a62208d6c0066a22d8195319546ebd'
  ],
  '.harness/team.json': [
    '975e766a8d669f2c0a3d2664257feb36a1b505fd22bed31cfdc24bd41a469ded',
    '20b0b693a113a13c2b4c96a85e222681f27a7f71b07f0c863065802892324d74',
    'bc4f1872fb685c86a5025a8e433e9ae4e93511b92a127efbfa0bdfabefb92502',
    'b48fe0f34fc06bdbf0ed6a1dc9a2484528f9dfcb3ee5ec861cbe5834cf592f9d',
    '3730a85e6931d4921aa9683a6ba4c459f28654d2abd7b1537aa779e9ec9b76b9',
    '36dad7d9c893930c08b7baa06647e6a95ef14957b49db9604a9e2d77b7fac030',
    '86945d3152be59c81e0bd28696fb7b80a6c24d0337fa899cd9fa4c5add405814',
    '74fcf26dbc50cc10cebb311e101bac0d67701e062c1d3bbdc2517fad7c53e5d3',
    '00edacf9c449a01a8c7c73d7e25b1c072910ff916fc5162dcc69feb70140b974',
    '12168e266edd01822f798385bf25702ff4991bfbe6b50f2f0807e3af4cf20c50'
  ]
};
const OLD_ROLE_MISSION_SHA = {
  'dev-engineer.json': ['10fc5c009384b4e955e69d1943dfe591164c4f976dedbb18ed3ee06add6ba974'],
  'qa-auditor.json': ['75df81945e4fc4508dfd96c1ff56338522e9a5ea02db7a394849e3d841b2d929'],
  'reviewer.json': [
    '12a00667bed3b4d2a0692f8f18b103a4e0f3b638ee0fd2f595a832fd574fd1a9',
    '7353fa5e7cbf241c661ac72025b752aaa46a2680168272792c3d7cb41fea4808',
    '283de608c428b0d9f6e179503d6e258178327b72415e99c977bbbe60dd4c0996'
  ],
  'security.json': ['1493b1f3cfb71f5969eb4a2e35d35d26b76427e9184b256d6780926476c1815b'],
  'ux-designer.json': ['a7daf890deea30a0fbdd2b1c0867654cf34dc6f8d95cb2179054ef13fe0038ab']
};
const matchesStock = (relPosix, text) => {
  const list = OLD_STOCK_SHA[relPosix];
  return Array.isArray(list) && (list.includes(sha256Norm(text, false)) || list.includes(sha256Norm(text, true)));
};

/**
 * Refresh an existing role JSON only when it was never hand-edited by the user (matches a prior stock role hash
 * or a prior stock mission with adapted writablePaths). Keeps custom/adapted paths and adds new template capabilities.
 */
function upgradeRole(existingText, templateText, fileName) {
  const relPosix = `.harness/roles/${fileName}`;
  if (matchesStock(relPosix, existingText)) return { text: templateText.replace(/\r\n?/g, '\n'), how: 'untouched template role -> latest instructions & paths' };
  let cur = null; let tpl = null;
  try { cur = JSON.parse(existingText); tpl = JSON.parse(templateText); } catch { return null; }
  if (!cur || !tpl || cur.name !== tpl.name) return null;
  const missions = OLD_ROLE_MISSION_SHA[fileName] || [];
  if (!missions.includes(sha256Norm(cur.mission, false))) return null;
  const nextTools = [...(Array.isArray(cur.allowedTools) ? cur.allowedTools : [])];
  for (const t of tpl.allowedTools || []) if (!nextTools.includes(t)) nextTools.push(t);
  const nextPaths = [...(Array.isArray(cur.writablePaths) ? cur.writablePaths : [])];
  for (const p of tpl.writablePaths || []) if (!nextPaths.includes(p)) nextPaths.push(p);
  const next = { ...cur, description: tpl.description, mission: tpl.mission, allowedTools: nextTools, writablePaths: nextPaths };
  const text = `${JSON.stringify(next, null, 2)}\n`;
  return sha256Norm(existingText, false) === sha256Norm(text, false) ? null : { text, how: 'updated role instructions/paths; kept your custom paths' };
}

const KEEP_IF_PRESENT = /^\.harness[\\/](memory[\\/]|inbox[\\/]|completed[\\/]|failed[\\/]|roles[\\/]|skills[\\/]|config\.json$|charter\.md$|backlog\.json$|team\.json$)/;
// A project's skills are its own and are kept. A BUILT-IN skill whose keywords line is still exactly an older shipped
// one, and that is otherwise identical to the new file, was never edited: it gets the new file (narrower keywords),
// so a fix for over-matching keywords reaches existing projects. Any other difference keeps the project's file.
const OLD_SKILL_KEYWORDS = {
  'security-guard': ['keywords: ["security", "auth", "login", "password", "token", "secret", "sql", "upload", "permission"]'],
  'api-craft': ['keywords: ["api", "endpoint", "route", "rest", "http", "json"]']
};
function untouchedOldSkill(relPath, mine, theirs) {
  const relPosix = relPath.split(path.sep).join('/');
  if (matchesStock(relPosix, mine) && sha256Norm(mine, false) !== sha256Norm(theirs, false)) {
    return relPosix.includes('brand-craft') ? 'untouched built-in UX skill -> non-overlapping keywords & token handoff' : 'starter stub -> Flow & State Table + foundation ref';
  }
  const m = relPosix.match(/^\.harness\/skills\/([^/]+)\/SKILL\.md$/);
  const olds = m && OLD_SKILL_KEYWORDS[m[1]];
  if (!olds) return '';
  const norm = (t) => t.replace(/\r\n/g, '\n');
  const kwLine = (t) => (norm(t).match(/^keywords:.*$/m) || [''])[0];
  const old = kwLine(mine);
  return olds.includes(old) && norm(mine).replace(old, kwLine(theirs)) === norm(theirs) ? 'built-in skill you had not edited: narrower keywords' : '';
}

// Clean defaults for a new project (used by a normal install and by --reset), so both follow the same rules.
const REMOVED_PROFILES = ['gemini', 'orca']; // engines the harness no longer supports (see docs/ENGINES.md)
function cleanCharter(text) {
  return text.replace(/^- Project objectives:[\s\S]*?(?=\n\n|\n## |(?![\s\S]))/m, OBJECTIVES_PLACEHOLDER)
    .replace(/^- autonomous: off$/m, '- autonomous: on'); // template default (use --autonomous off to opt out)
}
/** Returns the config text without removed engines (profiles and autoOrder), or null if it cannot be parsed or has no profiles. */
function cleanConfig(text) {
  let cfg = null; try { cfg = JSON.parse(text); } catch { return null; }
  if (!cfg || !cfg.profiles || typeof cfg.profiles !== 'object') return null;
  for (const k of REMOVED_PROFILES) delete cfg.profiles[k];
  if (Array.isArray(cfg.autoOrder)) cfg.autoOrder = cfg.autoOrder.filter((k) => !REMOVED_PROFILES.includes(k));
  if (REMOVED_PROFILES.includes(String(cfg.activeProfile).toLowerCase())) cfg.activeProfile = 'auto';
  return JSON.stringify(cfg, null, 2) + '\n';
}
// Known retired Antigravity template model defaults so existing projects migrate off discontinued IDs on upgrade
// while keeping any model ID the owner chose themselves.
const RETIRED_ANTIGRAVITY_MODEL = /^(?:gemini-3\.8-flash-|gemini-4-argon-)/i;

/**
 * Update an existing project's config.json from the template without overwriting the owner's choices:
 * removed engines are dropped (as on a new install), engine profiles the project lacks are added, keys a
 * profile lacks (e.g. new binaryCandidates) are filled in, retired Antigravity template defaults are refreshed,
 * and an unverified profile takes the template's invocation once the template marks that engine verified.
 * Returns { text, added[] } or null if either side is unreadable.
 */
function upgradeConfig(existingText, templateText) {
  let cur = null; let tpl = null;
  try { cur = JSON.parse(existingText); tpl = JSON.parse(cleanConfig(templateText) || 'null'); } catch { return null; }
  if (!cur || !tpl || typeof cur.profiles !== 'object' || !cur.profiles) return null;
  const cleaned = JSON.parse(cleanConfig(existingText));
  const added = [];
  for (const k of Object.keys(cur.profiles)) if (!(k in cleaned.profiles)) added.push(`-${k}`);
  for (const [name, prof] of Object.entries(tpl.profiles || {})) {
    if (!cleaned.profiles[name]) { cleaned.profiles[name] = prof; added.push(name); continue; }
    // An unverified profile never had its flags confirmed; once the template verified that engine, its tested invocation wins.
    if (prof.verified === true && cleaned.profiles[name].verified !== true) {
      for (const key of ['verified', 'note', 'args', 'promptVia', 'modelArgs', 'models', 'modelsNote']) {
        if (key in prof && JSON.stringify(cleaned.profiles[name][key]) !== JSON.stringify(prof[key])) { cleaned.profiles[name][key] = prof[key]; added.push(`${name}.${key}`); }
      }
    }
    for (const [key, val] of Object.entries(prof)) {
      if (!(key in cleaned.profiles[name])) { cleaned.profiles[name][key] = val; added.push(`${name}.${key}`); }
    }
  }
  const migrateModels = (curModels, tplModels, prefix) => {
    if (!curModels || !tplModels) return;
    for (const tier of ['fast', 'medium', 'high']) {
      const oldM = String(curModels[tier] || '');
      const nextM = tplModels[tier];
      if (nextM && RETIRED_ANTIGRAVITY_MODEL.test(oldM) && oldM !== nextM) {
        curModels[tier] = nextM;
        added.push(`${prefix}.${tier}`);
      }
    }
  };
  migrateModels(cleaned.profiles.antigravity?.models, tpl.profiles?.antigravity?.models, 'antigravity.models');
  if (cleaned.quotaFallback && typeof cleaned.quotaFallback === 'object' && tpl.quotaFallback) {
    for (const [k, fb] of Object.entries(cleaned.quotaFallback)) {
      if (fb?.engine === 'antigravity') migrateModels(fb.models, tpl.quotaFallback[k]?.models, `quotaFallback.${k}.models`);
    }
  }
  return { text: JSON.stringify(cleaned, null, 2) + '\n', added };
}
function cleanBacklog(text) {
  let src = {}; try { src = JSON.parse(text); } catch { /* broken backlog: use defaults */ }
  return JSON.stringify({ version: src.version || '2.0.0', project: '', maxAutoTasksPerRun: src.maxAutoTasksPerRun ?? 3, tasks: [] }, null, 2) + '\n';
}

function copyDir(from, to, rel = '.harness') {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const relPath = path.join(rel, entry.name);
    const s = path.join(from, entry.name); const d = path.join(to, entry.name);
    if (entry.isDirectory()) {
      if (TEMPLATE_ONLY.includes(relPath.split(path.sep).join('/'))) continue; // working methods for THIS template: never shipped to other projects
      if (['worktrees', 'staging', 'releases', 'visible'].includes(entry.name)) { fs.mkdirSync(d, { recursive: true }); continue; } // never copy history or open runs
      if (entry.name === 'sessions') { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, '.gitkeep'), ''); continue; }
      copyDir(s, d, relPath); continue;
    }
    if (RUNTIME.has(entry.name) || (/^(inbox|completed|failed)$/.test(path.basename(from)) && entry.name !== '.gitkeep')) continue;
    if (fs.existsSync(d) && relPath === path.join('.harness', 'config.json')) {
      const up = upgradeConfig(fs.readFileSync(d, 'utf8'), fs.readFileSync(s, 'utf8'));
      if (up && up.added.length) { fs.writeFileSync(d, up.text); report.push(`update ${relPath} (your settings kept; engine profile changes: ${up.added.join(', ')})`); continue; }
    }
    if (relPath === path.join('.harness', 'memory', 'me.md')) continue; // a person's own profile (git-ignored) never travels and is never touched
    if (relPath === path.join('.harness', 'memory', 'people.md')) continue; // the template team's page never travels; a project's own is kept
    if (path.dirname(relPath) === path.join('.harness', 'memory') && OWNER_WORK_FILES.includes(entry.name)) continue; // the template's own plan/roadmap/handoff never travel; a project's own are kept
    if (fs.existsSync(d)) {
      const oldSkillHow = untouchedOldSkill(relPath, fs.readFileSync(d, 'utf8'), fs.readFileSync(s, 'utf8'));
      if (oldSkillHow) { fs.copyFileSync(s, d); report.push(`update ${relPath} (${oldSkillHow})`); upgradedSkills.add(relPath.split(path.sep).join('/')); continue; }
      if (/^\.harness[\\/]roles[\\/][^\\/]+\.json$/.test(relPath)) {
        const roleUp = upgradeRole(fs.readFileSync(d, 'utf8'), fs.readFileSync(s, 'utf8'), entry.name);
        if (roleUp) { fs.writeFileSync(d, roleUp.text); report.push(`update ${relPath} (${roleUp.how})`); upgradedRoles.add(entry.name); continue; }
      }
    }
    if (fs.existsSync(d) && KEEP_IF_PRESENT.test(relPath)) { report.push(`kept   ${relPath} (already existed)`); continue; }
    if (relPath === path.join('.harness', 'memory', 'lessons.md')) { // the template owner's taught rules never travel
      fs.writeFileSync(d, LESSONS_TEMPLATE);
      report.push(`wrote  ${relPath} (no rules yet)`); continue;
    }
    if (relPath === path.join('.harness', 'memory', 'profile.md')) { // the template owner's personal profile never travels
      fs.writeFileSync(d, PROFILE_TEMPLATE);
      report.push(`wrote  ${relPath} (blank profile to fill in)`); continue;
    }
    if (relPath === path.join('.harness', 'charter.md')) { // the template owner's project objectives never travel
      fs.writeFileSync(d, cleanCharter(fs.readFileSync(s, 'utf8')));
      report.push(`wrote  ${relPath} (objectives left for you to fill in)`); continue;
    }
    if (relPath === path.join('.harness', 'config.json')) { // removed engines never travel
      const cleaned = cleanConfig(fs.readFileSync(s, 'utf8')); // broken or unexpected config: copy it unchanged
      if (cleaned) {
        fs.writeFileSync(d, cleaned);
        report.push(`wrote  ${relPath}`); continue;
      }
    }
    if (relPath === path.join('.harness', 'backlog.json')) { // the template's own tasks never travel: a new project starts with an empty backlog
      fs.writeFileSync(d, cleanBacklog(fs.readFileSync(s, 'utf8')));
      report.push(`wrote  ${relPath} (empty backlog)`); continue;
    }
    fs.copyFileSync(s, d);
    report.push(`wrote  ${relPath}`);
  }
}
// --reset: for a copy made with GitHub "Use this template" (or any project that has the harness), put the
// owner-specific files back to the clean defaults a new install gets. Nothing else is touched; git can undo it.
if (RESET) {
  const H = path.join(target, '.harness');
  if (!fs.existsSync(H)) { console.error(`No .harness/ folder in ${target}: nothing to reset. To install the harness, run without --reset.`); process.exit(1); }
  const off = (() => { const i = ARGS.indexOf('--autonomous'); return i > -1 && String(ARGS[i + 1]).toLowerCase() === 'off'; })();
  const steps = [
    ['memory/profile.md', () => PROFILE_TEMPLATE, 'blank profile to fill in'],
    ['memory/lessons.md', () => LESSONS_TEMPLATE, 'no taught rules'],
    ['charter.md', (t) => { const c = cleanCharter(t); return off ? c.replace(/^- autonomous: on$/m, '- autonomous: off') : c; }, `placeholder objectives, autonomous ${off ? 'off' : 'on'}`],
    ['config.json', (t) => cleanConfig(t), 'removed engines (gemini, orca) dropped'],
    ['backlog.json', (t) => cleanBacklog(t), 'empty backlog'],
  ];
  const done = [];
  for (const [rel, make, what] of steps) {
    const f = path.join(H, rel);
    if (!fs.existsSync(f)) { console.log(`  skip   .harness/${rel} (not found)`); continue; }
    const before = fs.readFileSync(f, 'utf8');
    const after = make(before);
    if (after == null) { console.log(`  skip   .harness/${rel} (could not read it as expected; left unchanged)`); continue; }
    if (after === before) { console.log(`  ok     .harness/${rel} (already clean)`); continue; }
    fs.writeFileSync(f, after);
    console.log(`  reset  .harness/${rel} (${what})`); done.push(`.harness/${rel}`);
  }
  // The template owner's team page lists their people: a template copy starts with nobody on it (git can undo this).
  const people = path.join(H, 'memory', 'people.md');
  if (fs.existsSync(people)) { fs.rmSync(people); console.log('  reset  .harness/memory/people.md (removed: the new team adds itself with memory.mjs me share)'); done.push('.harness/memory/people.md'); }
  // The template owner's plan, roadmap and handoff describe the template's own work: a copy starts without them.
  for (const name of OWNER_WORK_FILES) {
    const f = path.join(H, 'memory', name);
    if (fs.existsSync(f)) { fs.rmSync(f); console.log(`  reset  .harness/memory/${name} (removed: the plan workflow starts fresh with node .harness/plan.mjs)`); done.push(`.harness/memory/${name}`); }
  }
  console.log(done.length
    ? `\nReset ${done.length} file(s) in ${target}. Undo (if this folder is in git): git checkout -- ${done.join(' ')}\nNext: fill in .harness/memory/profile.md and the "Project objectives" in .harness/charter.md, then run: node .harness/doctor.mjs`
    : `\nNothing to reset in ${target}: it already has the clean defaults.`);
  process.exit(0);
}

const readJsonIf = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const preTeam = readJsonIf(path.join(target, '.harness', 'team.json'));
const preConfig = readJsonIf(path.join(target, '.harness', 'config.json'));
const preRoles = (() => {
  const r = {};
  const rd = path.join(target, '.harness', 'roles');
  try {
    for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) {
      const j = readJsonIf(path.join(rd, f));
      if (j?.name) r[String(j.name).toUpperCase()] = { ...j, file: f };
    }
  } catch { /* no roles dir yet */ }
  return r;
})();
const preHadBrandCraft = fs.existsSync(path.join(target, '.harness', 'skills', 'brand-craft', 'SKILL.md'));
const preManifestVersion = readJsonIf(path.join(target, '.harness', 'MANIFEST.json'))?.version || null;
const upgradedRoles = new Set();
const upgradedSkills = new Set();

copyDir(path.join(SRC, '.harness'), path.join(target, '.harness'));

// Product foundation (docs/foundation/): blank, short forms for PO, BA and UX/UI. A project's own filled-in files are never
// touched: a file is copied only when it does not exist (COPYFILE_EXCL refuses to overwrite even if one appears meanwhile).
for (const name of ['product.md', 'domain.md', 'brand.md']) {
  const from = path.join(SRC, 'docs', 'foundation', name); const to = path.join(target, 'docs', 'foundation', name);
  if (!fs.existsSync(from)) continue;
  if (fs.existsSync(to)) { report.push(`kept   docs/foundation/${name} (already existed)`); continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try { fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL); report.push(`wrote  docs/foundation/${name} (blank form to fill in)`); }
  catch { report.push(`kept   docs/foundation/${name} (already existed)`); }
}

// Fingerprint of the harness core code, so doctor can tell when a project (or an AI in it) edited the template's files.
const { hashCore, winCommandLine } = await import(pathToFileURL(path.join(target, '.harness', 'lib', 'common.mjs')).href);
const { expectedAgentFiles, loadRoles, loadTeam, readCharter, validateTeam, applyAdaptedScopes } = await import(pathToFileURL(path.join(target, '.harness', 'lib', 'governance.mjs')).href);
const healLib = await import(pathToFileURL(path.join(target, '.harness', 'lib', 'heal.mjs')).href);
const postRoles = loadRoles(path.join(target, '.harness', 'roles'));
const postConfig = readJsonIf(path.join(target, '.harness', 'config.json')) || {};
const postCharter = readCharter(path.join(target, '.harness', 'charter.md'));

// Refresh an existing template team.json when it was never customized away from the template team (keeps engine routing
// and adapted style/code globs; upgrades untouched pre-UX 3-lead teams or adds lead-ux design spec scope & brand-craft).
{
  const teamPath = path.join(target, '.harness', 'team.json');
  const tplTeamPath = path.join(SRC, '.harness', 'team.json');
  if (preTeam && fs.existsSync(teamPath) && fs.existsSync(tplTeamPath)) {
    const curRaw = fs.readFileSync(teamPath, 'utf8');
    const tplRaw = fs.readFileSync(tplTeamPath, 'utf8');
    const tplTeam = readJsonIf(tplTeamPath);
    let nextTeam = null; let how = '';
    if (matchesStock('.harness/team.json', curRaw) && sha256Norm(curRaw, false) !== sha256Norm(tplRaw, false)) {
      nextTeam = tplTeam;
      how = 'untouched template team -> added lead-ux docs/ux/**/*.md & brand-craft';
    } else if (tplTeam && Array.isArray(preTeam.members)) {
      const clone = JSON.parse(JSON.stringify(preTeam));
      const orch = clone.members.find((m) => m.id === 'orchestrator' && m.level === 'orchestrator' && String(m.role).toUpperCase() === 'PO_ARCHITECT');
      const hasCoreLeads = ['lead-ba', 'lead-dev', 'lead-qa'].every((id) => clone.members.some((m) => m.id === id && m.level === 'lead'));
      if (orch && hasCoreLeads) {
        const changes = [];
        const tplUx = tplTeam.members.find((m) => m.id === 'lead-ux');
        const ux = clone.members.find((m) => m.id === 'lead-ux' && m.level === 'lead' && String(m.role).toUpperCase() === 'UX_DESIGNER');
        const uxAgentExists = fs.existsSync(path.join(target, '.claude', 'agents', 'lead-ux.md'));
        const isOldSemver = (v) => { const p = String(v || '').split('.').map(Number); return p.length >= 3 && p[0] === 1 && p[1] === 0 && p[2] < 7; };
        if (!ux && !clone.members.some((m) => m.id === 'lead-ux') && tplUx && postRoles.UX_DESIGNER && clone.members.length === 4 && (!uxAgentExists || !preManifestVersion || isOldSemver(preManifestVersion))) {
          clone.members.push(JSON.parse(JSON.stringify(tplUx)));
          if (Array.isArray(orch.canDelegateTo) && !orch.canDelegateTo.includes('lead-ux')) orch.canDelegateTo.push('lead-ux');
          changes.push('added lead-ux');
        } else if (ux) {
          const otherOwnsDocsUx = clone.members.some((m) => m.id !== 'lead-ux' && m.id !== 'lead-ba' && (m.scope || []).some((s) => /^docs\/ux\//.test(s)));
          if (Array.isArray(ux.scope) && !ux.scope.some((s) => /^docs\/ux\//.test(s)) && ux.scope.some((s) => /\.(css|scss|less)$/.test(s)) && postRoles.UX_DESIGNER?.writablePaths?.includes('docs/ux/**') && !otherOwnsDocsUx) {
            ux.scope.push('docs/ux/**/*.md');
            changes.push('docs/ux/**/*.md');
          }
          const shouldAddBrand = !preHadBrandCraft || upgradedRoles.has('ux-designer.json') || changes.includes('docs/ux/**/*.md');
          const hasBrandSkill = fs.existsSync(path.join(target, '.harness', 'skills', 'brand-craft', 'SKILL.md'));
          const sk = Array.isArray(ux.skills) ? ux.skills : [];
          if (shouldAddBrand && hasBrandSkill && !sk.includes('brand-craft') && (sk.length === 0 || (sk.length === 1 && sk[0] === 'ui-craft'))) {
            ux.skills = ['brand-craft'];
            changes.push('brand-craft (slot 2 free)');
          } else if (upgradedSkills.has('.harness/skills/brand-craft/SKILL.md') && JSON.stringify(sk) === JSON.stringify(['ui-craft', 'brand-craft'])) {
            ux.skills = ['brand-craft'];
            changes.push('unpinned ui-craft from slot 2 (kept brand-craft)');
          }
        }
        if (changes.length) {
          nextTeam = clone;
          how = `kept your engine routing/scopes; added ${changes.join(', ')}`;
        }
      }
    }
    if (nextTeam) {
      const v = validateTeam(nextTeam, { roles: postRoles, charter: postCharter, plannerMaxWorkers: (postConfig.planner || {}).maxWorkers || 4, engines: Object.keys(postConfig.profiles || {}) });
      if (!v.errors.length) {
        fs.writeFileSync(teamPath, `${JSON.stringify(nextTeam, null, 2)}\n`);
        const idx = report.findIndex((r) => /^kept\s+\.harness[\\/]team\.json\b/.test(r));
        const msg = `update .harness/team.json (${how})`;
        if (idx > -1) report[idx] = msg; else report.push(msg);
      }
    }
  }
}
const postTeam = loadTeam(path.join(target, '.harness', 'team.json'));
let upgradedFrom = null; let upgradedTo = null; // for the "what's new" summary at the end
// The harness instructions in a project's AGENTS.md are updated on every install, as long as nobody edited them: they
// match a version the template once shipped (PAST_AGENTS_MD, every version up to 1.0.55) or the one the last install
// recorded in MANIFEST.json. Edited ones are kept, and the new text is written next to them for a person to merge.
const agentsMdHash = (t) => crypto.createHash('sha256').update(String(t).replace(/\r\n?/g, '\n').replace(/^<!-- agentic-harness -->\n/, '').replace(/^# .*\n/, '').trim()).digest('hex').slice(0, 16);
const PAST_AGENTS_MD = new Set(["ca53bf1fdff46b0a", "f22240d7d15414c2", "8dc6feea081980f1", "5372bf8a9d57d0cc", "cb5ce43f2b2ae79c", "a64dc23e8f06514f", "5dc6aaa2cd518dd3", "9b6f4307dc3d9423", "b6570d76960e7b6a", "2cf6acc9a1cd9936", "db3caf2c74b59f05", "cb3edc4c8c8e2bb5", "acc483c05f0dff82", "d584836bec3502be", "3b610cc9b0af6ad7", "18d2177f40b41ebd", "ed54c9c70a46b6b6", "3d3051be04b74f98", "0edc4f87d143462c", "19cbce75e05bdf66", "f14cb4eb8c4bf8fc", "49631ca402b10a85", "208472c29565cb17", "01205ecda772881c", "008899765e74cd71", "03c34f8ac2c369d9", "4f1bd44f87135fe9", "68298da03e2fc7c8", "c572bf2bef0295d3", "8a9f4135b689f944", "7a3cd9b37e1d796e", "31971be8b247788a", "2f2b6af56e97395c", "cd3ead88fe787acc", "253f1df8408bad7d", "9c065802010f9357", "ee3dc0ba9374e34b", "04615bf31d293e37", "68d01f7707715ed7", "e263df686eb309fb", "a78da0ed3f055786", "a82e2d7504f083b7", "e8c393d945201e15", "bf8ac8150c245b99", "ce81180c809753cc", "714478b5b93e4ea9", "2bdba1551836028a", "007709fc33080a40", "1d067a9d916fc292", "6671e3bbd89e5197"]);
let PREV_AGENTS_MD = '';
// Fingerprints of the stock .claude/commands files the last install wrote (MANIFEST.json "stock", since 1.0.76). A command that
// still has its recorded fingerprint was never edited, so an update refreshes it, without a hand-kept list of old hashes.
let PREV_STOCK = {};
// Core files a newer harness no longer ships (Skill Foundry's lib/skill-fetch.mjs and lib/foundry-check.mjs, 1.0.59):
// before, an update left them behind, and the new MANIFEST counted them as core. Now a file is removed when the last
// install recorded it and nobody changed it since (its fingerprint still matches). One that was changed is kept, and
// the report says so.
{
  const prev = (() => { try { return JSON.parse(fs.readFileSync(path.join(target, '.harness', 'MANIFEST.json'), 'utf8')); } catch { return null; } })();
  if (prev?.template === 'agentic-harness' && prev.files && typeof prev.files === 'object' && path.resolve(target) !== path.resolve(SRC)) {
    const shipped = new Set(Object.keys(hashCore(SRC)));
    const now = hashCore(target);
    for (const [rel, h] of Object.entries(prev.files)) {
      if (shipped.has(rel) || !now[rel]) continue;
      if (now[rel] === h) { fs.rmSync(path.join(target, rel)); report.push(`removed ${rel} (no longer part of the harness; you had not changed it)`); }
      else report.push(`! kept ${rel}: the harness no longer ships it, but it was changed here; delete it if nothing of yours uses it`);
    }
  }
}
/** { '.claude/commands/<file>.md': sha256 } of the commands this template ships. */
function stockCommandHashes(root) {
  const dir = path.join(root, '.claude', 'commands');
  const walk = (d, rel = '') => { try { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), `${rel}${e.name}/`) : e.name.endsWith('.md') ? [`${rel}${e.name}`] : [])); } catch { return []; } };
  return Object.fromEntries(walk(dir).sort().map((rel) => [`.claude/commands/${rel}`, sha256Norm(fs.readFileSync(path.join(dir, rel), 'utf8'), false)]));
}
const stockAgentsMd = (t) => PAST_AGENTS_MD.has(agentsMdHash(t)) || (PREV_AGENTS_MD && agentsMdHash(t) === PREV_AGENTS_MD);
{
  const version = (() => { try { return JSON.parse(fs.readFileSync(path.join(SRC, 'package.json'), 'utf8')).version; } catch { return null; } })();
  // installing the same version again must change nothing: keep the first installedAt while version and fingerprints are identical
  // only what the template ships: a file kept above (changed, no longer shipped) is not recorded as harness core
  const shippedCore = new Set(Object.keys(hashCore(SRC)));
  const files = Object.fromEntries(Object.entries(hashCore(target)).filter(([rel]) => path.resolve(target) === path.resolve(SRC) || shippedCore.has(rel)));
  const before = (() => { try { return JSON.parse(fs.readFileSync(path.join(target, '.harness', 'MANIFEST.json'), 'utf8')); } catch { return null; } })();
  const same = before && before.template === 'agentic-harness' && before.version === version && JSON.stringify(before.files) === JSON.stringify(files) && typeof before.installedAt === 'string';
  if (before?.version && version && before.version !== version) { upgradedFrom = before.version; upgradedTo = version; }
  if (typeof before?.agentsMd === 'string') PREV_AGENTS_MD = before.agentsMd;
  if (before?.stock && typeof before.stock === 'object') PREV_STOCK = before.stock;
  const stock = stockCommandHashes(SRC);
  fs.writeFileSync(path.join(target, '.harness', 'MANIFEST.json'), `${JSON.stringify({ template: 'agentic-harness', version, installedAt: same ? before.installedAt : new Date().toISOString(), note: 'Fingerprints of the harness core code from the template. Do not edit: doctor compares them; re-install to update.', files, agentsMd: agentsMdHash(fs.readFileSync(path.join(SRC, 'AGENTS.md'), 'utf8')), stock, protect: healLib.protectionSpec(SRC) }, null, 2)}
`);
  report.push('wrote  .harness/MANIFEST.json (fingerprints of the harness core)');
}

const MARK = '<!-- agentic-harness -->';
const POINTER = `${MARK}\n## Agentic harness\n\nThis project has an agentic harness in \`.harness/\`. Read and follow \`AGENTS.md\` (section "Agentic harness" or the whole file) and the user's memory in \`.harness/memory/profile.md\`, \`.harness/memory/lessons.md\`, and \`.harness/memory/auto-lessons.md\` (or \`node .harness/memory.mjs context --goal "..." --files "..."\`) before working. Save permanent user rules with \`node .harness/memory.mjs remember "<rule>"\` and local technical pitfalls with \`node .harness/memory.mjs learn "<lesson>"\`. Never edit the harness core (\`.harness/*.mjs\`, \`.harness/lib/**\`): it comes from the template; report harness bugs instead of patching them here.\n`;
const OLD_POINTER_RE = /<!-- agentic-harness -->\r?\n## Agentic harness\r?\n+This project has an agentic harness in `\.harness\/`\.[^\n]*report harness bugs instead of patching them here\.\r?\n?/;
const LEGACY_STOCK_POINTERS = {
  'CLAUDE.md': '# CLAUDE.md\n\nAll instructions for this project live in AGENTS.md. The imports below load it and the\nuser\'s memory into every Claude Code session automatically.\n\n@AGENTS.md\n@.harness/memory/profile.md\n@.harness/memory/lessons.md',
  'GEMINI.md': '# GEMINI.md (Antigravity)\n\nRead and follow `AGENTS.md` in this folder before doing anything — it explains the\n`.harness/` agentic harness and the user\'s memory in `.harness/memory/`.\n\n@AGENTS.md\n@.harness/memory/profile.md\n@.harness/memory/lessons.md',
  '.github/copilot-instructions.md': '# Copilot instructions\n\nBefore answering, read and follow `AGENTS.md` at the repository root. It explains the\n`.harness/` agentic harness and requires you to read the user\'s memory first:\n`.harness/memory/profile.md` and `.harness/memory/lessons.md`. When the user corrects you or\nstates a preference, save it with `node .harness/memory.mjs remember "<rule>"`.',
  '.cursor/rules/harness.mdc': '---\ndescription: Agentic harness + user memory — read AGENTS.md first\nalwaysApply: true\n---\n\nBefore answering, read and follow `AGENTS.md` at the project root. It explains the\n`.harness/` agentic harness and requires you to read the user\'s memory first:\n`.harness/memory/profile.md` and `.harness/memory/lessons.md`. When the user corrects you or\nstates a preference, save it with `node .harness/memory.mjs remember "<rule>"`.',
  '.windsurfrules': 'Before answering, read and follow `AGENTS.md` at the project root. It explains the\n`.harness/` agentic harness and requires you to read the user\'s memory first:\n`.harness/memory/profile.md` and `.harness/memory/lessons.md`. When the user corrects you or\nstates a preference, save it with `node .harness/memory.mjs remember "<rule>"`.'
};

for (const rel of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md', '.cursor/rules/harness.mdc', '.windsurfrules']) {
  const d = path.join(target, rel); const s = path.join(SRC, rel);
  fs.mkdirSync(path.dirname(d), { recursive: true });
  if (!fs.existsSync(d)) { fs.copyFileSync(s, d); report.push(`wrote  ${rel}`); continue; }
  const body = fs.readFileSync(d, 'utf8');
  if (body.includes(MARK) && rel === 'AGENTS.md') {
    const at = body.indexOf(MARK); const section = body.slice(at);
    const add = `${MARK}\n${fs.readFileSync(s, 'utf8').replace(/^# .*\n/, '# Agentic harness\n')}`;
    if (section.replace(/\r\n?/g, '\n').trim() === add.trim()) report.push(`kept   ${rel} (harness section up to date)`);
    else if (stockAgentsMd(section)) { fs.writeFileSync(d, `${body.slice(0, at).replace(/\s*$/, '')}\n\n${add}`); report.push(`updated the harness section of ${rel} (now a short map, details in .harness/GUIDE.md; your own part is kept)`); }
    else { fs.writeFileSync(path.join(target, '.harness', 'AGENTS.new.md'), add); report.push(`! kept   the harness section of ${rel}: it was edited by hand, so the new one is in .harness/AGENTS.new.md (merge it, then delete that file)`); }
    continue;
  }
  if (body.includes(MARK)) {
    if (rel !== 'AGENTS.md' && !body.includes('auto-lessons.md') && OLD_POINTER_RE.test(body)) {
      fs.writeFileSync(d, body.replace(OLD_POINTER_RE, POINTER));
      report.push(`updated harness pointer in ${rel}`);
    } else {
      report.push(`kept   ${rel} (harness section already present)`);
    }
    continue;
  }
  if (rel !== 'AGENTS.md' && LEGACY_STOCK_POINTERS[rel] && body.replace(/\r\n/g, '\n').trim() === LEGACY_STOCK_POINTERS[rel]) {
    fs.copyFileSync(s, d);
    report.push(`updated ${rel} (cross-tool rule parity)`);
    continue;
  }
  // Copies written by an earlier install (the template's own files carry no marker) or by a release before the marker
  // existed: they already hold the harness instructions, so appending again would duplicate them.
  const legacy = rel === 'AGENTS.md'
    ? /This project contains an \*\*Agentic Harness\*\*|^# Agentic harness\s*$/m.test(body)
    : /\.harness\/memory\/profile\.md/.test(body) && /agentic harness|AGENTS\.md/i.test(body);
  if (legacy && rel === 'AGENTS.md') {
    const cur = fs.readFileSync(s, 'utf8');
    if (body.replace(/\r\n?/g, '\n').trim() === cur.replace(/\r\n?/g, '\n').trim()) { report.push(`kept   ${rel} (harness instructions up to date)`); continue; }
    if (stockAgentsMd(body)) { fs.writeFileSync(d, cur); report.push(`updated ${rel} (the harness instructions: now a short map, details in .harness/GUIDE.md)`); continue; }
    fs.writeFileSync(path.join(target, '.harness', 'AGENTS.new.md'), cur);
    report.push(`! kept   ${rel}: it was edited by hand, so the new harness instructions are in .harness/AGENTS.new.md (merge them, then delete that file)`); continue;
  }
  if (legacy) { report.push(`kept   ${rel} (harness instructions already present)`); continue; }
  // Their AGENTS.md exists: append the full harness instructions; others just get the pointer.
  const add = rel === 'AGENTS.md' ? `${MARK}\n${fs.readFileSync(s, 'utf8').replace(/^# .*\n/, '# Agentic harness\n')}` : POINTER;
  fs.writeFileSync(d, `${body.replace(/\s*$/, '')}\n\n${add}`);
  report.push(`added  harness section to existing ${rel}`);
}

const srcTasks = JSON.parse(fs.readFileSync(path.join(SRC, '.vscode', 'tasks.json'), 'utf8'));
const tasksPath = path.join(target, '.vscode', 'tasks.json');
fs.mkdirSync(path.dirname(tasksPath), { recursive: true });
if (!fs.existsSync(tasksPath)) { fs.writeFileSync(tasksPath, JSON.stringify(srcTasks, null, 2)); report.push('wrote  .vscode/tasks.json'); }
else {
  try {
    const theirs = JSON.parse(fs.readFileSync(tasksPath, 'utf8'));
    theirs.tasks = [...(theirs.tasks || []).filter((t) => !String(t.label).startsWith('Harness:')), ...srcTasks.tasks];
    const ids = new Set(srcTasks.inputs.map((i) => i.id));
    theirs.inputs = [...(theirs.inputs || []).filter((i) => !ids.has(i.id)), ...srcTasks.inputs];
    fs.writeFileSync(tasksPath, JSON.stringify(theirs, null, 2));
    report.push('merged Harness tasks into existing .vscode/tasks.json');
  } catch {
    fs.writeFileSync(path.join(target, '.vscode', 'tasks.harness.json'), JSON.stringify(srcTasks, null, 2));
    report.push('! .vscode/tasks.json has comments or is invalid JSON — wrote .vscode/tasks.harness.json; copy its tasks in by hand');
  }
}

// Claude Code project config: untouched stock commands/agents are refreshed on upgrade (custom edits are kept);
// settings.json is MERGED (union of permission rules, hook added once), never overwritten.
{
  const srcClaude = path.join(SRC, '.claude');
  if (fs.existsSync(srcClaude)) {
    const preExpectedAgents = preTeam ? expectedAgentFiles(preTeam, preRoles, preConfig || {}) : {};
    const preExpectedPostCfg = preTeam ? expectedAgentFiles(preTeam, preRoles, postConfig || {}) : {};
    const postExpectedAgents = postTeam ? expectedAgentFiles(postTeam, postRoles, postConfig || {}) : {};
    // Never recurse into or copy local .claude/worktrees/ or .claude/skills/ when installing from a template checkout.
    const walk = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (!rel && (e.name === 'worktrees' || e.name === 'skills') ? [] : (e.isDirectory() ? walk(path.join(dir, e.name), path.join(rel, e.name)) : [path.join(rel, e.name)])));
    for (const rel of walk(srcClaude).filter((f) => f !== 'settings.json' && !f.startsWith('settings.local') && !/^skills[\\/]/.test(f))) {
      const d = path.join(target, '.claude', rel);
      const s = path.join(srcClaude, rel);
      const relPosix = rel.split(path.sep).join('/');
      const keyPosix = `.claude/${relPosix}`;
      fs.mkdirSync(path.dirname(d), { recursive: true });
      if (!fs.existsSync(d)) {
        const gen = relPosix.startsWith('agents/') ? postExpectedAgents[path.basename(relPosix)] : null;
        if (gen) fs.writeFileSync(d, gen);
        else fs.copyFileSync(s, d);
        report.push(`wrote  .claude/${rel}`);
        continue;
      }
      const curRaw = fs.readFileSync(d, 'utf8');
      if (relPosix.startsWith('agents/')) {
        const agentFile = path.basename(relPosix);
        const targetContent = postExpectedAgents[agentFile] || fs.readFileSync(s, 'utf8');
        if (sha256Norm(curRaw, false) === sha256Norm(targetContent, false)) {
          report.push(`kept   .claude/${rel} (already existed)`);
        } else if (matchesStock(keyPosix, curRaw)
          || (preExpectedAgents[agentFile] && sha256Norm(curRaw, false) === sha256Norm(preExpectedAgents[agentFile], false))
          || (preExpectedPostCfg[agentFile] && sha256Norm(curRaw, false) === sha256Norm(preExpectedPostCfg[agentFile], false))) {
          fs.writeFileSync(d, targetContent.replace(/\r\n?/g, '\n'));
          report.push(`update .claude/${rel} (${postExpectedAgents[agentFile] ? 'synced with latest team/roles' : 'untouched template agent -> latest rubric'})`);
        } else {
          report.push(`kept   .claude/${rel} (already existed; customized)`);
        }
        continue;
      }
      const tplRaw = fs.readFileSync(s, 'utf8');
      if (sha256Norm(curRaw, false) === sha256Norm(tplRaw, false)) {
        report.push(`kept   .claude/${rel} (already existed)`);
      } else if (matchesStock(keyPosix, curRaw) || PREV_STOCK[keyPosix] === sha256Norm(curRaw, false)) {
        fs.copyFileSync(s, d);
        report.push(`update .claude/${rel} (untouched template command -> latest workflow)`);
      } else {
        report.push(`kept   .claude/${rel} (already existed; customized)`);
      }
    }
    const srcSet = JSON.parse(fs.readFileSync(path.join(srcClaude, 'settings.json'), 'utf8'));
    const setPath = path.join(target, '.claude', 'settings.json');
    fs.mkdirSync(path.dirname(setPath), { recursive: true });
    if (!fs.existsSync(setPath)) { fs.writeFileSync(setPath, JSON.stringify(srcSet, null, 2) + '\n'); report.push('wrote  .claude/settings.json'); }
    else {
      try {
        const mine = JSON.parse(fs.readFileSync(setPath, 'utf8'));
        mine.permissions = mine.permissions || {};
        for (const k of ['allow', 'ask', 'deny']) {
          // a rule the project already puts in a stricter list is not added to a looser one
          const stricter = { allow: ['ask', 'deny'], ask: ['deny'], deny: [] }[k];
          const have = new Set([...(mine.permissions[k] || [])]);
          for (const r of srcSet.permissions[k] || []) if (!stricter.some((o) => (mine.permissions[o] || []).includes(r))) have.add(r);
          mine.permissions[k] = [...have];
        }
        mine.hooks = mine.hooks || {};
        mine.hooks.SessionStart = mine.hooks.SessionStart || [];
        const cmd = (srcSet.hooks.SessionStart[0].hooks[0] || {}).command;
        for (const entry of mine.hooks.SessionStart) {
          for (const h of entry?.hooks || []) {
            if (typeof h?.command === 'string' && h.command.includes('$CLAUDE_PROJECT_DIR/.harness/hook-session.mjs')) h.command = cmd;
          }
        }
        const present = JSON.stringify(mine.hooks.SessionStart).includes('hook-session.mjs');
        if (!present) mine.hooks.SessionStart.push(srcSet.hooks.SessionStart[0]);
        // PreToolUse guard (hook-guard.mjs): added once; a project's own PreToolUse hooks stay
        mine.hooks.PreToolUse = mine.hooks.PreToolUse || [];
        const guardPresent = JSON.stringify(mine.hooks.PreToolUse).includes('hook-guard.mjs');
        if (!guardPresent && srcSet.hooks.PreToolUse?.[0]) mine.hooks.PreToolUse.push(srcSet.hooks.PreToolUse[0]);
        // 1.0.74: Cursor runs these hooks with its own Delete tool; an untouched pre-1.0.74 guard matcher gets Delete added.
        let matcherUpdated = false;
        for (const g of mine.hooks.PreToolUse) {
          if (g?.matcher === 'Edit|Write|MultiEdit|NotebookEdit|Bash|PowerShell' && JSON.stringify(g.hooks || []).includes('hook-guard.mjs')) { g.matcher = srcSet.hooks.PreToolUse[0].matcher; matcherUpdated = true; }
        }
        // Stop gate (hook-stop.mjs): added once; a project's own Stop hooks stay
        mine.hooks.Stop = mine.hooks.Stop || [];
        const stopPresent = JSON.stringify(mine.hooks.Stop).includes('hook-stop.mjs');
        if (!stopPresent && srcSet.hooks.Stop?.[0]) mine.hooks.Stop.push(srcSet.hooks.Stop[0]);
        // Plan reminder (plan.mjs hook, 1.0.53): added once; prints nothing unless a PLAN.md step is in progress
        mine.hooks.UserPromptSubmit = mine.hooks.UserPromptSubmit || [];
        const planPresent = JSON.stringify(mine.hooks.UserPromptSubmit).includes('plan.mjs hook');
        if (!planPresent && srcSet.hooks.UserPromptSubmit?.[0]) mine.hooks.UserPromptSubmit.push(srcSet.hooks.UserPromptSubmit[0]);
        // What a compaction summary must keep (hook-session.mjs --pre-compact, 1.0.80): added once when the template ships it
        let preCompactAdded = false;
        if (srcSet.hooks.PreCompact?.[0]) {
          mine.hooks.PreCompact = mine.hooks.PreCompact || [];
          if (!JSON.stringify(mine.hooks.PreCompact).includes('hook-session.mjs')) { mine.hooks.PreCompact.push(srcSet.hooks.PreCompact[0]); preCompactAdded = true; }
        }
        fs.writeFileSync(setPath, JSON.stringify(mine, null, 2) + '\n');
        report.push(`merged harness rules${present ? '' : ' + SessionStart hook'}${guardPresent ? '' : ' + PreToolUse guard'}${stopPresent ? '' : ' + Stop gate'}${planPresent ? '' : ' + plan reminder'}${preCompactAdded ? ' + PreCompact note' : ''}${matcherUpdated ? ' + Delete in the guard matcher (Cursor)' : ''} into existing .claude/settings.json`);
      } catch {
        fs.writeFileSync(path.join(target, '.claude', 'settings.harness.json'), JSON.stringify(srcSet, null, 2) + '\n');
        report.push('! .claude/settings.json is not valid JSON — wrote .claude/settings.harness.json; merge it by hand');
      }
    }
  }
}

// Antigravity runtime hooks (.agents/hooks.json): SessionStart, PreToolUse guard, Stop gate.
// Merged by top-level hook key ("agentic-harness"), preserving any custom hooks the project already defined.
{
  const srcAgyHooks = path.join(SRC, '.agents', 'hooks.json');
  if (fs.existsSync(srcAgyHooks)) {
    const srcObj = JSON.parse(fs.readFileSync(srcAgyHooks, 'utf8'));
    const dstPath = path.join(target, '.agents', 'hooks.json');
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });
    if (!fs.existsSync(dstPath)) {
      fs.writeFileSync(dstPath, JSON.stringify(srcObj, null, 2) + '\n');
      report.push('wrote  .agents/hooks.json (Antigravity SessionStart + PreToolUse guard + plan reminder + Stop gate)');
    } else {
      try {
        const mine = JSON.parse(fs.readFileSync(dstPath, 'utf8'));
        const before = JSON.stringify(mine['agentic-harness'] || null);
        const next = JSON.stringify(srcObj['agentic-harness']);
        if (before !== next) {
          mine['agentic-harness'] = srcObj['agentic-harness'];
          fs.writeFileSync(dstPath, JSON.stringify(mine, null, 2) + '\n');
          report.push('merged harness hooks into existing .agents/hooks.json');
        } else {
          report.push('kept   .agents/hooks.json (harness hooks already present)');
        }
      } catch {
        fs.writeFileSync(path.join(target, '.agents', 'hooks.harness.json'), JSON.stringify(srcObj, null, 2) + '\n');
        report.push('! .agents/hooks.json is not valid JSON — wrote .agents/hooks.harness.json; merge it by hand');
      }
    }
  }
}

// Codex hooks (.codex/hooks.json): the session note and the harness guard (hook-guard.mjs --codex). New installs get them;
// a project that already had the harness gets them only with --codex-hooks (its setup stays as it was). Codex runs project
// hooks only after the person trusts them once (/hooks in Codex). Not yet tried in a real Codex session.
let codexHooksWritten = false;
{
  const srcCodex = path.join(SRC, '.codex', 'hooks.json');
  const dstCodex = path.join(target, '.codex', 'hooks.json');
  const want = !ARGS.includes('--no-codex-hooks') && (preManifestVersion === null || ARGS.includes('--codex-hooks'));
  if (fs.existsSync(srcCodex) && want) {
    const srcObj = JSON.parse(fs.readFileSync(srcCodex, 'utf8'));
    fs.mkdirSync(path.dirname(dstCodex), { recursive: true });
    if (!fs.existsSync(dstCodex)) {
      fs.writeFileSync(dstCodex, JSON.stringify(srcObj, null, 2) + '\n');
      codexHooksWritten = true;
      report.push('wrote  .codex/hooks.json (Codex session note + harness guard; Codex asks you to trust it once: /hooks)');
    } else {
      try {
        const mine = JSON.parse(fs.readFileSync(dstCodex, 'utf8'));
        if (JSON.stringify(mine).includes('hook-guard.mjs')) report.push('kept   .codex/hooks.json (harness hooks already present)');
        else {
          mine.hooks = mine.hooks && typeof mine.hooks === 'object' ? mine.hooks : {};
          for (const [ev, groups] of Object.entries(srcObj.hooks)) mine.hooks[ev] = [...(Array.isArray(mine.hooks[ev]) ? mine.hooks[ev] : []), ...groups];
          fs.writeFileSync(dstCodex, JSON.stringify(mine, null, 2) + '\n');
          codexHooksWritten = true;
          report.push('merged harness hooks into existing .codex/hooks.json (Codex asks you to trust them once: /hooks)');
        }
      } catch {
        fs.writeFileSync(path.join(target, '.codex', 'hooks.harness.json'), JSON.stringify(srcObj, null, 2) + '\n');
        report.push('! .codex/hooks.json is not valid JSON — wrote .codex/hooks.harness.json; merge it by hand');
      }
    }
  } else if (fs.existsSync(dstCodex) && (() => { try { return fs.readFileSync(dstCodex, 'utf8').includes('hook-guard.mjs'); } catch { return false; } })()) {
    report.push('kept   .codex/hooks.json (harness hooks already present)');
  } else if (fs.existsSync(srcCodex) && !ARGS.includes('--no-codex-hooks') && !fs.existsSync(dstCodex)) {
    report.push('note   Codex users: add the harness guard for Codex with  --codex-hooks  on this install command (new in 1.0.62)');
  }
}

// --guard-on-failure block|continue (1.0.73) and --codex-on-failure block|continue (1.0.71, R11, Codex only): the guard
// blocks when it breaks inside node, but only the app itself can block when the guard cannot run at all (node missing,
// a timeout). Claude Code 2.1.295+ and Codex 0.173+ read "onFailure": "block" on a command hook. Set only on request: the
// hook files are shared with teammates whose app may be older; doctor suggests it when the app on this machine is new enough.
{
  const pick = (flag) => { const i = ARGS.indexOf(flag); return i >= 0 ? String(ARGS[i + 1] || '').toLowerCase() : null; };
  const all = pick('--guard-on-failure'); const codexOnly = pick('--codex-on-failure');
  const flag = all !== null ? '--guard-on-failure' : '--codex-on-failure';
  const jobs = all !== null ? [['Claude Code', path.join(target, '.claude', 'settings.json'), all], ['Codex', path.join(target, '.codex', 'hooks.json'), all]]
    : codexOnly !== null ? [['Codex', path.join(target, '.codex', 'hooks.json'), codexOnly]] : [];
  for (const [app, file, val] of jobs) {
    const rel = path.relative(target, file).replaceAll('\\', '/');
    if (!['block', 'continue'].includes(val)) { report.push(`! ${flag} needs "block" or "continue"; ${rel} not changed`); continue; }
    let h = null; try { h = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none or broken */ }
    const handlers = (h?.hooks?.PreToolUse || []).flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks : [])).filter((x) => String(x?.command || '').includes('hook-guard.mjs'));
    if (!handlers.length) { if (h || app === 'Codex' && all === null) report.push(`! ${flag}: no harness guard in ${rel}${app === 'Codex' ? ' (add it with --codex-hooks)' : ''}; nothing changed there`); continue; }
    for (const x of handlers) {
      if (val === 'block') { x.onFailure = 'block'; if (app === 'Claude Code' && x.timeout === undefined) x.timeout = 30; } else delete x.onFailure;
    }
    fs.writeFileSync(file, JSON.stringify(h, null, 2) + '\n');
    report.push(val === 'block'
      ? `set    ${rel} onFailure: block on the harness guard (${app === 'Codex' ? 'Codex 0.173+; Codex asks you to trust the changed hook once: /hooks' : 'Claude Code 2.1.295+; a 30 s timeout so a stuck guard blocks soon'}. Undo: ${flag} continue)`
      : `set    ${rel} guard back to the ${app} default (a guard that cannot run lets the step through)`);
  }
}

// In a PROJECT the harness core and runtime hook configs are read-only for Claude Code (people and agents use the harness,
// they do not edit it; a fix belongs in the template). The template repository itself has no such rule, so maintainers can work on it.
{
  const setPath = path.join(target, '.claude', 'settings.json');
  // Only Edit(path) rules exist for files: Claude Code applies them to every file-editing tool (Edit, Write, ...). A Write(path) rule is reported as invalid.
  const CORE_DENY = [...healLib.CORE_DENY]; // one list, shared with doctor --fix (lib/heal.mjs)
  if (codexHooksWritten || (() => { try { return fs.readFileSync(path.join(target, '.codex', 'hooks.json'), 'utf8').includes('hook-guard.mjs'); } catch { return false; } })()) CORE_DENY.push('Edit(.codex/hooks.json)');
  try {
    const s = JSON.parse(fs.readFileSync(setPath, 'utf8'));
    s.permissions = s.permissions || {};
    // Releases 1.0.1-1.0.3 also wrote invalid Write(.harness/...) rules (Claude Code reports them): remove those when re-installing.
    const OLD_INVALID = ['Write(.harness/*.mjs)', 'Write(.harness/lib/**)', 'Write(.harness/MANIFEST.json)'];
    const deny = new Set((s.permissions.deny || []).filter((r) => !OLD_INVALID.includes(r)));
    const removed = (s.permissions.deny || []).length - deny.size;
    const before = deny.size; CORE_DENY.forEach((r) => deny.add(r));
    if (deny.size !== before || removed) { s.permissions.deny = [...deny]; fs.writeFileSync(setPath, JSON.stringify(s, null, 2) + '\n'); report.push('added  .claude/settings.json deny rules: the harness core is read-only in this project'); }
  } catch { /* no or invalid settings.json: reported above */ }
}

const gi = path.join(target, '.gitignore');
// npm leaves .gitignore out of packages (npx installs), so fall back to this copy. A test keeps it equal to .gitignore.
const GITIGNORE_BLOCK = "# agentic-harness runtime (machine-specific or personal; never commit to a public template)\n.harness/state.json\n.harness/*.tmp\n.harness/telemetry.log\n.harness/daemon.pid\n.harness/engine-probe.json\n.harness/update-check.json\n.harness/auto-state.json\n.harness/approvals.json\n.harness/live.log\n.harness/inbox/*\n.harness/completed/*\n.harness/failed/*\n.harness/staging/*\n.harness/releases/*\n.harness/visible/*\n.harness/worktrees/*\n.harness/memory/sessions/*\n.harness/memory/auto-lessons.md\n# Each person's own profile (name, language, answer style, hats); profile.md is the shared project profile\n.harness/memory/me.md\n# The folder/* form (instead of folder/) keeps each folder's .gitkeep, so the folders exist in the template.\n!.harness/**/.gitkeep\n\n# charter.md, backlog.json, roles/ and skills/ ARE committed (they define the project's governance).\n# profile.md and lessons.md ARE committed (the template ships generic starter versions).\n# In your own PUBLIC project, if they hold personal details, uncomment these two lines:\n# .harness/memory/profile.md\n# .harness/memory/lessons.md\n\n# Personal Claude Code overrides (never commit)\n.claude/settings.local.json\n# Personal profile and rules for this checkout (Claude Code loads it automatically)\nCLAUDE.local.md\n\n# A demo project created by `npm run demo` (examples/make-demo.mjs) lives next to the template, not in it\n/demo-project/\n\n# Per-person state and secrets (never commit)\n.agent-state/\n.env\n.env.*\n!.env.example\n";
const giSrc = path.join(SRC, '.gitignore');
const giBlock = fs.existsSync(giSrc) ? fs.readFileSync(giSrc, 'utf8') : GITIGNORE_BLOCK;
const existing = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
if (!existing.includes('# agentic-harness runtime')) { fs.writeFileSync(gi, `${existing.replace(/\s*$/, '')}${existing ? '\n\n' : ''}${giBlock}`); report.push('updated .gitignore'); }
// Projects installed before 1.0.25 have the block but not the personal me.md line: add only that line.
else if (!/^\.harness\/memory\/me\.md\s*$/m.test(existing)) { fs.writeFileSync(gi, `${existing.replace(/\s*$/, '')}\n# Each person's own profile (name, language, answer style, hats); profile.md is the shared project profile\n.harness/memory/me.md\n`); report.push('added .harness/memory/me.md (personal profile) to .gitignore'); }
// Projects installed before 1.0.31 have the block but not the update-check cache line: add only that line.
// (The Skill Foundry cache lines added from 1.0.32 are no longer added: since 1.0.59 an update deletes those caches, below.)
for (const [line, what] of [['.harness/update-check.json', 'update check cache']]) {
  const cur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  const esc = line.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  if (cur.includes('# agentic-harness runtime') && !new RegExp(`^${esc}\\s*$`, 'm').test(cur)) {
    fs.writeFileSync(gi, `${cur.replace(/\s*$/, '')}\n${line}\n`); report.push(`added ${line} (${what}) to .gitignore`);
  }
}

// Caches of the removed Skill Foundry integration (1.0.59): nothing reads or writes them now, so an update deletes them.
for (const name of ['skill-registry.json', 'skill-fetch.lock', 'foundry-check.json']) {
  const f = path.join(target, '.harness', name);
  if (path.resolve(target) !== path.resolve(SRC) && fs.existsSync(f)) { try { fs.rmSync(f); report.push(`removed .harness/${name} (old Skill Foundry cache, no longer used)`); } catch { /* in use: harmless, it is git-ignored */ } }
}

// Line endings: the harness parses its own files (charter.md, team.json, slash commands…) with LF-based rules. On Windows
// with core.autocrlf=true a teammate's clone would get CRLF and those rules could misread them, so pin LF for the files
// the harness owns. Only these paths: the project's own code keeps whatever line endings it already uses.
const GA_MARK = '# agentic-harness: keep its files LF on every OS';
const GA_BLOCK = `${GA_MARK} (its scripts parse them; CRLF from core.autocrlf would break that)\n.harness/** text eol=lf\n.claude/** text eol=lf\n.agents/** text eol=lf\nAGENTS.md text eol=lf\nCLAUDE.md text eol=lf\nGEMINI.md text eol=lf\n`;
{
  const ga = path.join(target, '.gitattributes');
  const have = fs.existsSync(ga) ? fs.readFileSync(ga, 'utf8') : '';
  if (!have.includes(GA_MARK)) {
    fs.writeFileSync(ga, `${have.replace(/\s*$/, '')}${have ? '\n\n' : ''}${GA_BLOCK}`);
    report.push(have ? 'added  harness line-ending rules to existing .gitattributes' : 'wrote  .gitattributes (LF for the harness files)');
  }
}

// Smart engine routing: a freshly installed team.json gets each role routed to an AI CLI that is actually usable on
// this machine (team.mjs auto-assign). A team.json the project already had is never touched. --no-auto-assign skips it.
if (!ARGS.includes('--no-auto-assign') && report.some((r) => r.replaceAll('\\', '/').startsWith('wrote  .harness/team.json'))) {
  const r = spawnSync(process.execPath, [path.join(target, '.harness', 'team.mjs'), 'auto-assign'], { cwd: target, encoding: 'utf8', env: { ...process.env, HARNESS_ROOT: target } });
  const found = /Usable AI engines on this machine: (.*)/.exec(r.stdout || '');
  const routed = r.status === 0 && /Wrote the "engine"/.test(r.stdout || '');
  report.push(routed
    ? `routed team roles to your engines (${found ? found[1] : '?'}); see them with  node .harness/team.mjs show`
    : `note   no AI tool allowed for background runs yet${found && !/^none\b/i.test(found[1].trim()) ? ` (${found[1]})` : ''}; your editor works without one. For background runs: node .harness/engines.mjs, then node .harness/team.mjs auto-assign`);
}

// Autonomous mode ships ON (it only acts on READY tasks you add, and plans new ones only once the charter objectives
// are filled in). `--autonomous off` writes a freshly installed charter with it switched off. A charter that already
// existed in the project is never touched.
const optI = process.argv.indexOf('--autonomous');
if (optI > -1) {
  const want = String(process.argv[optI + 1] || '').toLowerCase();
  if (!['on', 'off'].includes(want)) { console.error('--autonomous takes "on" or "off".'); process.exit(1); }
  const cp = path.join(target, '.harness', 'charter.md');
  if (want === 'off' && report.some((r) => r.replaceAll('\\', '/').startsWith('wrote  .harness/charter.md')) && fs.existsSync(cp)) {
    fs.writeFileSync(cp, fs.readFileSync(cp, 'utf8').replace(/^- autonomous: on$/m, '- autonomous: off'));
    report.push('set   autonomous mode OFF in the new .harness/charter.md');
  }
}

// Adaptive project layout scopes: for newly written .harness/team.json or .harness/charter.md, widen scopes additively
// to cover non-template project folders (app/, components/, styles/, cmd/, e2e/, etc.) and Go/Python test conventions.
// Existing team.json, charter.md, roles/*.json, or custom .claude/agents/*.md in the project are never modified.
if (!ARGS.includes('--no-adapt-scopes')) {
  const wroteFile = (rel) => report.some((r) => r.replaceAll('\\', '/').startsWith(`wrote  ${rel}`));
  const allowTeam = wroteFile('.harness/team.json');
  const allowCharter = wroteFile('.harness/charter.md');
  if (allowTeam || allowCharter) {
    const allowSyncAgents = !report.some((r) => /^kept +\.claude\/agents\//.test(r.replaceAll('\\', '/')));
    const res = applyAdaptedScopes(target, {
      allowTeam,
      allowCharter,
      allowRoles: {
        UX_DESIGNER: wroteFile('.harness/roles/ux-designer.json'),
        QA_AUDITOR: wroteFile('.harness/roles/qa-auditor.json'),
        BA_ANALYST: wroteFile('.harness/roles/ba-analyst.json')
      },
      allowSyncAgents
    });
    if (res.applied) {
      const sig = [...new Set([...(res.layout.rootCodeFiles || []), ...res.layout.extraCodeDirs, ...res.layout.extraStyleDirs, ...res.layout.extraTestDirs, ...res.layout.extraDocDirs])].slice(0, 6).join(', ');
      report.push(`adapted scopes in ${res.writtenFiles.join(', ')} for detected project layout (${sig || 'Go/Python test files'})`);
    }
  }
}

// Skills: the harness installs and fetches none (Skill Foundry is no longer used, 1.0.59). People bring their own SKILL.md
// skills (.claude/skills/, .agents/skills/) and give one to harness workers with  node .harness/team.mjs link-skill.
// Skills an earlier install put in the project are never touched: they keep working through their pointers.
if (ARGS.includes('--with-skills') || ARGS.includes('--no-skills')) report.push('note   --with-skills / --no-skills do nothing any more: the harness no longer installs Skill Foundry skills. Add your own skill to .agents/skills/ or .claude/skills/, then: node .harness/team.mjs link-skill <its folder> --roles <ROLE>');

// An update says so (an "Installed" headline and the first-time steps read as if the project started over).
const isUpdate = Boolean(preManifestVersion);
console.log(isUpdate
  ? `Updated the agentic harness in ${target}${upgradedFrom && upgradedTo ? ` (${upgradedFrom} → ${upgradedTo})` : ` (already ${preManifestVersion}: files refreshed, nothing new)`}\n`
  : `Installed the agentic harness into ${target}\n`);
// Say just enough (clig.dev): one line per group of the harness's own files, every other line as it is (files the person
// fills in, their own files merged, warnings). --verbose lists every file.
{
  const GROUPS = [['.harness/', 'harness files in .harness/'], ['.claude/agents/', 'named agents in .claude/agents/'], ['.claude/commands/', 'slash commands in .claude/commands/']];
  const OWN = /^\.harness\/(config\.json|charter\.md|team\.json|backlog\.json)$/;
  const counts = new Map(); const firstAt = new Map(); const shown = [];
  const normReport = (l) => l.replace(/^((?:!\s+)?(?:wrote|updated|update|kept|added|merged)\s+)(\S+)/, (all, pre, p) => (path.isAbsolute(p) ? all : pre + p.replaceAll('\\', '/')));
  report.forEach((raw) => {
    const l = normReport(raw);
    const m = VERBOSE ? null : /^(wrote|updated|kept)\s+(\S+)(?: \(already existed\))?$/.exec(l);
    const file = m ? m[2] : '';
    // The owner's own settings stay on their own line, so a re-install shows they were kept.
    const g = m && !OWN.test(file) && GROUPS.find(([pre]) => file.startsWith(pre));
    if (!g) { shown.push(l); return; }
    const key = `${m[1]}|${g[0]}`;
    if (!counts.has(key)) { counts.set(key, 0); firstAt.set(key, shown.length); shown.push(key); }
    counts.set(key, counts.get(key) + 1);
  });
  shown.forEach((l) => {
    if (!counts.has(l)) { console.log(`  ${l}`); return; }
    const [verb, pre] = l.split('|');
    const n = counts.get(l);
    let label = GROUPS.find(([p]) => p === pre)[1];
    if (n === 1) label = label.replace(/^(\w+)s /, '$1 ');
    console.log(`  ${verb.padEnd(6)} ${n} ${label}${verb === 'kept' ? ' (yours, already there, unchanged)' : ''}`);
  });
  if (!VERBOSE && counts.size) console.log('  (add --verbose to list every file)');
}
if (isUpdate && !VERBOSE) console.log(`
Done. Next: node .harness/doctor.mjs, then commit the updated harness files (git status lists them) so teammates and every AI
get the same version. Your config, charter, team, backlog and memory were kept. (--verbose shows the first-time steps.)`);
else console.log(`
Done. Your project now has the agentic harness. The workflow:
  human -> controller (task, charter, backlog, team) -> orchestrator (your editor session) -> named agents -> verify -> report to you
Next steps:
  1. Check the setup:  node .harness/doctor.mjs, then commit the new harness files (git status lists them), so your
     teammates and every AI tool get them too.
     (Working in your editor needs nothing more. Only background runs need one AI tool allowed once, with your own quota:
      node .harness/engines.mjs)
  2. Tell it about the project in plain words: the "(fill me)" lines in .harness/charter.md ("Project objectives") and in
     docs/foundation/product.md, domain.md, brand.md (your editor AI can ask you the questions and fill them in).
  3. Ask for work in plain words:
       Claude Code:   open the folder, accept the trust dialog once, restart the session, then type
                      /harness <what you want done>     (it picks the right flow and shows the named agents working)
                      /harness:simple <your idea>       (for people who do not code: plain steps, results in plain words)
       Antigravity, Cursor, VS Code:  just ask your AI; it follows AGENTS.md  (current state: node .harness/hook-session.mjs --brief)
       Terminal:      node .harness/start.mjs   (numbered menu and live status)
  Several AI tools (claude, agy, codex)? See https://github.com/sumtaimo/Agentic-Harness/blob/release/docs/MULTI-MODEL-SETUP.md, then  node .harness/team.mjs auto-assign
  Autonomous mode is ON by default; it only acts on READY tasks you add. Turn it off: set "- autonomous: off" in .harness/charter.md
  (or install with  --autonomous off ). Every file above is plain text in your project; nothing is installed globally.`);

// What's new: on an upgrade, the CHANGELOG.md headlines of every version after the one this project had.
if (upgradedFrom && upgradedTo) {
  const num = (v) => String(v).split('.').map((n) => Number(n) || 0);
  const newer = (a, b) => { const x = num(a); const y = num(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  let text = ''; try { text = fs.readFileSync(path.join(SRC, 'CHANGELOG.md'), 'utf8'); } catch { /* an older template without a changelog */ }
  const entries = [...text.matchAll(/^## (\d+\.\d+\.\d+)[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)].filter(([, v]) => newer(v, upgradedFrom) && !newer(v, upgradedTo));
  console.log(`\nWhat's new (${upgradedFrom} → ${upgradedTo}):`);
  if (!entries.length) console.log('  (no CHANGELOG.md entries found; see the release branch history)');
  for (const [, v, body] of entries) {
    console.log(`  ${v}`);
    for (const m of body.matchAll(/^- (.+)$/gm)) {
      const bold = m[1].match(/^\*\*([^*]+)\*\*/);
      const line = (bold ? bold[1] : m[1].replace(/\*\*/g, '').split(/(?<=\.)\s/)[0]).replace(/\s+/g, ' ').trim();
      console.log(`    • ${line.length > 110 ? `${line.slice(0, 107)}…` : line}`);
    }
  }
  console.log('  Details, settings/hook changes and migration steps: CHANGELOG.md in the harness repository (branch release).');
}
