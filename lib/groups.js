// Topic groups for the alignment table (VisibleThread-style % alignment per area).
export const GROUPS = {
  'Governance': ['governance_organisation', 'testing_validation_certification'],
  'OT / rail cyber': ['railway_cybersecurity', 'ot_cybersecurity', 'scada_signalling_security'],
  'Network & access': ['network_security', 'access_control_identity', 'cryptography_keys'],
  'Detect & respond': ['incident_detection_response', 'vulnerability_patch', 'bcdr'],
  'Data & supply chain': ['data_protection', 'supply_chain', 'physical_security', 'integration_interfaces', 'it_cybersecurity'],
  'Safety': ['functional_safety', 'rams'],
};
export const inGroup = (r, g) => r.classes?.some((c) => GROUPS[g].includes(c));
