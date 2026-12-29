// DOAJ files journals under Library of Congress classes, whose headings are a century old. These are the ones worth a page, with today's words.
const L = `Medicine and health|Medicine
General medicine|Medicine: Medicine (General)
Oncology|Medicine: Internal medicine: Neoplasms. Tumors. Oncology. Including cancer and carcinogens
Neuroscience and neurology|Medicine: Internal medicine: Neurosciences. Biological psychiatry. Neuropsychiatry
Psychiatry|Medicine: Internal medicine: Neurosciences. Biological psychiatry. Neuropsychiatry: Neurology. Diseases of the nervous system: Psychiatry
Cardiology|Medicine: Internal medicine: Specialties of internal medicine: Diseases of the circulatory (Cardiovascular) system
Infectious diseases|Medicine: Internal medicine: Infectious and parasitic diseases
Emergency and critical care|Medicine: Internal medicine: Medical emergencies. Critical care. Intensive care. First aid
Public health|Medicine: Public aspects of medicine
Surgery|Medicine: Surgery
Nursing|Medicine: Nursing
Dentistry|Medicine: Dentistry
Pediatrics|Medicine: Pediatrics
Pharmacology|Medicine: Therapeutics. Pharmacology
Science|Science
Mathematics|Science: Mathematics
Computer science|Science: Mathematics: Instruments and machines
Physics|Science: Physics
Chemistry|Science: Chemistry
Biology|Science: Biology (General)
Ecology|Science: Biology (General): Ecology
Botany|Science: Botany
Zoology|Science: Zoology
Geology|Science: Geology
Engineering and technology|Technology
Civil and general engineering|Technology: Engineering (General). Civil engineering (General)
Electrical engineering and electronics|Technology: Electrical engineering. Electronics. Nuclear engineering
Mechanical engineering|Technology: Mechanical engineering and machinery
Chemical technology and materials|Technology: Chemical technology
Information technology|Technology: Technology (General): Industrial engineering. Management engineering: Information technology
Food science and nutrition|Technology: Home economics: Nutrition. Foods and food supply
Environmental engineering|Technology: Environmental technology. Sanitary engineering
Agriculture|Agriculture
Veterinary medicine|Agriculture: Animal culture: Veterinary medicine
Forestry|Agriculture: Forestry
Environmental science|Geography. Anthropology. Recreation: Environmental sciences
Geography|Geography. Anthropology. Recreation: Geography (General)
Anthropology|Geography. Anthropology. Recreation: Anthropology
Sports science|Geography. Anthropology. Recreation: Recreation. Leisure: Sports
Social sciences|Social Sciences
Economics|Social Sciences: Economic theory. Demography
Business|Social Sciences: Commerce: Business
Accounting|Social Sciences: Commerce: Business: Accounting. Bookkeeping
Finance|Social Sciences: Finance
Management|Social Sciences: Industries. Land use. Labor: Management. Industrial management
Sociology|Social Sciences: Sociology (General)
Urban studies|Social Sciences: Communities. Classes. Races: Urban groups. The city. Urban sociology
Criminology and social welfare|Social Sciences: Social pathology. Social and public welfare. Criminology
Gender and family studies|Social Sciences: The family. Marriage. Woman
Education|Education
Teaching and special education|Education: Special aspects of education
Psychology|Philosophy. Psychology. Religion: Psychology
Philosophy|Philosophy. Psychology. Religion: Philosophy (General)
Religious studies|Philosophy. Psychology. Religion: Religions. Mythology. Rationalism
Islamic studies|Philosophy. Psychology. Religion: Islam. Bahai Faith. Theosophy, etc.: Islam
Law|Law
Political science|Political science
International relations|Political science: International relations
Public administration|Political science: Political institutions and public administration (General)
Languages and literature|Language and Literature
Linguistics|Language and Literature: Philology. Linguistics: Language. Linguistic theory. Comparative grammar
Communication and media|Language and Literature: Philology. Linguistics: Communication. Mass media
Literary studies|Language and Literature: Literature (General)
Romance languages and literatures|Language and Literature: Romanic languages|Language and Literature: French literature - Italian literature - Spanish literature - Portuguese literature
History|History (General) and history of Europe|History America|Auxiliary sciences of history
Archaeology|Auxiliary sciences of history: Archaeology
Latin American history|History America: Latin America. Spanish America
Arts|Fine Arts
Architecture|Fine Arts: Architecture
Music|Music and books on Music
Library and information science|Bibliography. Library science. Information resources
Military and naval studies|Military Science|Naval Science`;
export const SUBJECTS = L.split('\n').map((l) => { const [name, ...paths] = l.split('|'); return { name, paths }; });
/** Names of the pages a journal belongs on. */
export const subjectsOf = (paths) => SUBJECTS.filter((s) => s.paths.some((p) => paths.some((x) => x === p || x.startsWith(`${p}: `)))).map((s) => s.name);
