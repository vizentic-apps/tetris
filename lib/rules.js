// Rule-based requirement detection and term flagging (EN/FR/DE/NL/ES).
// Used as the extractor when no AI key is configured, and for the document review highlights.

export const TERMS = {
  obligation: /\b(shall|must|is required to|are required to|mandatory|doit|doivent|devra|devront|est tenu|sont tenus|obligatoire(?:ment)?|exigée?s?|muss|müssen|moet|moeten|debe|deben)\b/gi,
  advisory: /\b(should|may|could|recommended|preferably|devrait|devraient|peut|peuvent|recommandée?s?|sollte|sollten|kann|zou moeten|mag|debería)\b/gi,
  vague: /\b(as appropriate|where possible|if necessary|as required|and\/or|etc\.?|tbd|tbc|approximately|adequate|sufficient|reasonable|best effort|state of the art|user[- ]friendly|le cas échéant|si nécessaire|dans la mesure du possible|suffisante?s?|adéquate?s?|environ)(?=\W|$)/gi,
};

const CYBER = /cyber|security level|\bSL-?T?\s?[1-4]\b|62443|50701|27001|27002|nis ?2|encrypt|chiffr|cryptograph|authenti|\bmfa\b|firewall|pare-feu|\bsoc\b|siem|vulnerab|vulnérab|patch|correctif|incident|\blogs?\b|journalis|access control|contrôle d.accès|password|mot de passe|intrusion|malware|antivirus|hardening|durcissement|sécurité (?:informatique|des systèmes d.information)|\bssi\b|pentest|test d.intrusion|backup|sauvegarde|disaster recovery|plan de reprise|continuity|continuité/i;
const SAFETY = /\bSIL ?[0-4]?\b|safety|sécurité ferroviaire|sûreté de fonctionnement|\brams\b|5012[689]|hazard|danger|fail-?safe|functional safety|sécurité fonctionnelle/i;

const CLASS_RULES = [
  ['railway_cybersecurity', /50701|railway|ferroviaire|rail/i],
  ['functional_safety', /\bSIL\b|functional safety|sécurité fonctionnelle|5012[89]/i],
  ['rams', /\brams\b|5012[6]|reliability|fiabilité|availability|disponibilité/i],
  ['ot_cybersecurity', /62443|\bot\b|iacs|industrial/i],
  ['scada_signalling_security', /scada|signal|interlocking|enclenchement|cbtc|ertms|etcs/i],
  ['network_security', /network|réseau|firewall|pare-feu|segmentation|zone|conduit|vpn/i],
  ['access_control_identity', /authenti|\bmfa\b|access|accès|identit|password|mot de passe|privileg/i],
  ['cryptography_keys', /encrypt|chiffr|cryptograph|\bpki\b|certificat|key management|clés?/i],
  ['vulnerability_patch', /vulnerab|vulnérab|patch|correctif|cve/i],
  ['incident_detection_response', /incident|\bsoc\b|siem|log|journal|detect|détect|monitor|supervis/i],
  ['bcdr', /continuity|continuité|disaster|reprise|backup|sauvegarde|recovery/i],
  ['supply_chain', /sub-?contract|sous-trait|supply chain|chaîne d.approvisionnement|third[- ]party|tiers|sbom/i],
  ['data_protection', /personal data|données personnelles|gdpr|rgpd|privacy|hébergement|hosting|data localisation/i],
  ['physical_security', /physical|physique|badge|cctv|vidéo/i],
  ['integration_interfaces', /interface|integration|intégration|api/i],
  ['testing_validation_certification', /test|validation|certif|homolog|audit/i],
  ['governance_organisation', /policy|politique|governance|gouvernance|organi[sz]ation|iso 27001|isms|smsi|training|formation|responsib/i],
];

export function classify(text) {
  const cyber = CYBER.test(text);
  const safety = SAFETY.test(text);
  const category = cyber && safety ? 'safety_and_cyber' : cyber ? 'cybersecurity' : safety ? 'safety' : 'other';
  const classes = category === 'other' ? [] : CLASS_RULES.filter(([, re]) => re.test(text)).map(([c]) => c);
  return { category, classes };
}

const has = (re, s) => new RegExp(re.source, 'i').test(s);

export function splitSentences(pageText) {
  return pageText
    .replace(/\r/g, '')
    .split(/(?<=[.;!?])\s+(?=[A-ZÀ-Ý0-9•\-])|\n{2,}|\n(?=\s*(?:[-•*▪]|\d+(?:\.\d+)*[.)]?|[a-z][.)])\s)/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const SECTION = /^(?:§\s*)?(\d+(?:\.\d+){0,5})[.)]?\s+\S/;

// pages: array of page texts (index 0 = page 1). Returns requirement candidates with page refs.
export function extractByRules(pages) {
  const out = [];
  let section = null;
  pages.forEach((pageText, i) => {
    for (const s of splitSentences(pageText)) {
      const m = s.match(SECTION);
      if (m) section = m[1];
      if (s.length < 25 || s.length > 1500) continue;
      const mandatory = has(TERMS.obligation, s);
      const advisory = !mandatory && /\b(should|recommended|devrait|devraient|recommandée?s?|sollte|sollten|zou moeten|debería)\b/i.test(s);
      if (!mandatory && !advisory) continue;
      out.push({
        text: s,
        page: i + 1,
        section,
        req_type: mandatory ? 'mandatory' : 'optional',
        priority: mandatory ? 'must' : 'should',
        ambiguity: has(TERMS.vague, s) ? 'Vague wording: ' + [...new Set(s.match(TERMS.vague).map((t) => t.toLowerCase()))].join(', ') : null,
        ...classify(s),
      });
    }
  });
  return out;
}

// Splits text into segments tagged with a term kind, for highlighting.
export function highlight(text) {
  const re = new RegExp(`(${TERMS.obligation.source})|(${TERMS.advisory.source})|(${TERMS.vague.source})`, 'gi');
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], kind: m[1] ? 'obligation' : m[3] ? 'advisory' : 'vague' });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

export function termCounts(text) {
  const counts = {};
  for (const [kind, re] of Object.entries(TERMS)) {
    counts[kind] = {};
    for (const m of text.matchAll(new RegExp(re.source, 'gi'))) {
      const k = m[0].toLowerCase();
      counts[kind][k] = (counts[kind][k] ?? 0) + 1;
    }
  }
  return counts;
}
