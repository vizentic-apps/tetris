-- DEV ONLY - MOCK DATA for local testing. Not loaded in production (the real data comes from the clone).
insert into instruments (key,country,region,title,instrument_type,domain,issuing_body,status,binding_level,verification_status,summary,obligations,penalties,official_url,railway_relevance) values
('mock-ma-cyber','Morocco','North Africa','MOCK Law No. 05-20 on cybersecurity','law','cybersecurity','DGSSI','in_force','legislation','verified_secondary','Sets security obligations for public bodies and critical infrastructure operators.','Incident notification; security audits; hosting of sensitive data in-country.','Fines','https://example.org/mock-ma-cyber','indirect'),
('mock-ma-dp','Morocco','North Africa','MOCK Law No. 09-08 on personal data protection','law','data_protection','CNDP','in_force','legislation','metadata_only','Personal data protection framework.','Declaration to CNDP; consent; security of processing.','Fines','https://example.org/mock-ma-dp','none'),
('mock-iec62443','International','International standards','MOCK IEC 62443-3-3 System security requirements and security levels','standard','railway_cybersecurity','IEC','published','voluntary_standard','metadata_only','Security levels SL1-SL4 for IACS.',null,null,'https://example.org/mock-62443','direct'),
('mock-ts50701','International','International standards','MOCK CLC/TS 50701 Railway applications - Cybersecurity','standard','railway_cybersecurity','CENELEC','published','voluntary_standard','metadata_only','Railway cybersecurity lifecycle.',null,null,'https://example.org/mock-50701','direct'),
('mock-sn-cyber','Senegal','West Africa','MOCK Cybersecurity strategy 2022','strategy','cybersecurity','Ministry','published','policy_strategy','metadata_only','National strategy.',null,null,null,'unknown');
insert into documents (id,instrument_key,url,kind,full_text,pages) values (1,'mock-ma-cyber','https://example.org/mock-ma-cyber','html','MOCK text',1),(2,'mock-iec62443','https://example.org/mock-62443','pdf','MOCK text',3);
insert into chunks (document_id,instrument_key,ord,content) values
(1,'mock-ma-cyber',0,'MOCK Article 12. Operators of vital infrastructure shall notify the DGSSI of any security incident without delay and host sensitive data on the national territory.'),
(1,'mock-ma-cyber',1,'MOCK Article 13. Operators shall carry out a security audit of their information systems every year by a qualified provider.'),
(2,'mock-iec62443',0,'MOCK SR 1.1 Human user identification and authentication. The control system shall provide the capability to identify and authenticate all human users.');
insert into instrument_relations values ('mock-ts50701','mock-iec62443','aligns_with','MOCK');
insert into countries values ('Morocco','North Africa','high',null,null),('Senegal','West Africa','medium',null,null);

insert into tenders (id,ref,title,client,country,kind,scope,deadline,clarification_deadline,status) values
(1,'MOCK-MA-SIG-001','MOCK Signalling modernisation (CBTC + interlocking)','MOCK Rail Office','Morocco','AO','Signalling, OCC','2027-03-31','2027-01-15','clarifying'),
(2,'MOCK-SN-OCC-002','MOCK OCC cybersecurity upgrade','MOCK Metro','Senegal','RFP','SOC, OCC network',current_date + 5,null,'analysing');
insert into requirements (tender_id,req_ref,text,category,assessment,req_type,priority,classes,doc,page,section,gap) values
(1,'CCTP §4.1.1','The Contractor shall design and maintain the system in accordance with CLC/TS 50701 and IEC 62443.','cybersecurity','compliant','mandatory','must','{railway_cybersecurity,governance_organisation}','CCTP','12','4.1.1',null),
(1,'CCTP §4.1.2','The target security level of the interlocking shall be SL4.','safety_and_cyber','non_compliant','mandatory','must','{railway_cybersecurity,functional_safety,scada_signalling_security}','CCTP','12','4.1.2','Product certified SL2 only'),
(1,'CCTP §4.2.1','A cybersecurity risk assessment per IEC 62443-3-2 shall be delivered at design review.','cybersecurity','compliant','mandatory','must','{railway_cybersecurity,ot_cybersecurity}','CCTP','13','4.2.1',null),
(1,'CCTP §4.3.1','Security logs shall be retained for 12 months and hosted in Morocco.','cybersecurity','partially_compliant','mandatory','must','{incident_detection_response,data_protection}','CCTP','14','4.3.1','Hosting location TBD'),
(1,'CCTP §4.3.4','The Contractor should provide a 24/7 SOC service where possible.','cybersecurity','to_be_clarified','optional','should','{incident_detection_response}','CCTP','15','4.3.4',null),
(1,'CCTP §4.4.2','Multi-factor authentication shall be enforced for all remote maintenance access.','cybersecurity','insufficient_evidence','mandatory','must','{access_control_identity}','CCTP','16','4.4.2',null),
(1,'CCTP §5.1','The system shall achieve SIL4 for vital functions.','safety','compliant','mandatory','must','{functional_safety,rams}','CCTP','20','5.1',null),
(2,'RFP 3.1','The supplier must maintain an ISO 27001 certified ISMS.','cybersecurity','compliant','mandatory','must','{governance_organisation}','RFP','8','3.1',null),
(2,'RFP 3.4','Patches shall be deployed within 30 days of release.','cybersecurity','partially_compliant','mandatory','must','{vulnerability_patch}','RFP','9','3.4','OT patch window 90 days');
insert into requirement_links (requirement_id,instrument_key,clause,relation,rationale,confidence,obligation_type,basis) values
(1,'mock-ts50701',null,'mandated_by','Explicitly cited','high','contractually_mandatory','fact'),
(2,'mock-iec62443','SL4','mandated_by','SL target','high','contractually_mandatory','fact'),
(4,'mock-ma-cyber','Art. 12','mandated_by','Local hosting','medium','legally_mandatory','interpretation');
insert into risks (tender_id,requirement_id,title,category,likelihood,impact,owner) values
(1,2,'SL4 not achievable with current product','certification_approval',4,5,'Cyber architect'),
(1,4,'Log hosting location unclear','legal_regulatory',3,4,'Bid manager'),
(1,null,'Schedule pressure on certification','cost_schedule',3,3,'PM'),
(2,9,'Patch SLA penalties','contractual_liability',2,3,'Service manager');
insert into actions (tender_id,requirement_id,risk_id,gap,action,responsible_role,timeline,phase,pre_award_mandatory,status,verification_method) values
(1,2,1,'SL2 vs SL4','Propose SL-T derivation per IEC 62443-3-2 and compensating countermeasures','Cyber architect','Before submission','1_pre_submission',true,'open','Risk assessment report'),
(1,4,2,'Hosting','Sign MoU with local SOC provider','Bid manager','Before submission','1_pre_submission',true,'in_progress','Signed MoU'),
(2,9,4,'Patch SLA','Negotiate OT patch window','Service manager','Negotiation','2_negotiation',false,'open',null);
insert into clarifications (tender_id,requirement_id,question,status,theme) values
(1,2,'Can the SL-T for the interlocking be derived from the zone risk assessment instead of fixed SL4?','sent','Security level'),
(1,5,'Is the 24/7 SOC mandatory or optional?','draft','SOC');
insert into evidence (tender_id,requirement_id,description,kind,available,reference) values
(1,1,'IEC 62443-4-1 process certificate','documentary',true,'CERT-001'),
(1,6,'MFA configuration guide','technical',false,null);
insert into responses values (1,'compliant','We comply.','Our lifecycle follows TS 50701 and IEC 62443.',null,null);
insert into reg_alerts (instrument_key,change,affected_tenders,status) values ('mock-ma-cyber','{"obligations_changed": true}','{MOCK-MA-SIG-001}','new');
insert into ta_organizations (slug,name) values ('default','MOCK Organisation');
insert into ta_capa_actions (org_id,domain,title,priority,owner_name,due_date,status) values (1,'cybersecurity','Renew ISO 27001 surveillance audit','high','CISO',current_date - 3,'open');
select setval(pg_get_serial_sequence('documents','id'), 10);
