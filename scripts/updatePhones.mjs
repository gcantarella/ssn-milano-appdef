import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const idx = line.indexOf('=');
  if (idx > 0) env[line.slice(0, idx)] = line.slice(idx + 1).replace(/^"|"$/g, '');
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

// Mappatura recapiti ufficiali SSN & Libera Professione (LP / Privato)
const ASST_PHONES = {
  'ASST NORD MILANO': { ssn: '800 638 638 / 02 999599', lp: '02 5799 1 (Centralino)' },
  'ASST FATEBENEFRATELLI SACCO': { ssn: '800 638 638 / 02 999599', lp: '800 890 890' },
  'ASST SANTI PAOLO E CARLO': { ssn: '800 638 638 / 02 999599', lp: '02 8184 4141 (S. Paolo) / 02 4022 2034 (S. Carlo)' },
  'ASST GRANDE OSPEDALE METROPOLITANO NIGUARDA': { ssn: '800 638 638 / 02 999599', lp: '02 6444 2409' },
  'IRCCS OSPEDALE POLICLINICO DI MILANO': { ssn: '800 638 638 / 02 999599', lp: '02 5503 4422' },
  'ASST CENTRO SPECIALISTICO ORTOPEDICO TRAUMATOLOGICO GAETANO PINI/CTO': { ssn: '800 638 638 / 02 999599', lp: '800 890 890' },
  'I.R.C.C.S. IST.. NEUROLOGICO "C.BESTA"': { ssn: '800 638 638 / 02 999599', lp: '02 2660 21' },
  'ISTITUTO NAZIONALE DEI TUMORI': { ssn: '800 638 638 / 02 999599', lp: '02 2390 1' },
  'ASST RHODENSE': { ssn: '800 638 638 / 02 999599', lp: '800 890 890' },
  'ASST MELEGNANO E DELLA MARTESANA': { ssn: '800 638 638 / 02 999599', lp: '800 890 890' },
  'ASST OVEST MILANESE': { ssn: '800 638 638 / 02 999599', lp: '800 843 843' },
  'ASST DI LODI': { ssn: '800 638 638 / 02 999599', lp: '02 9995 99' },
};

const EEPA_RULES = [
  // Gruppi principali
  { match: /CDI CENTRO DIAGNOSTICO ITALIANO/i, ssn: '02 48317 555', lp: '02 48317 444' },
  { match: /AUXOLOGICO/i, ssn: '02 61911 2501', lp: '02 61911 2500' },
  { match: /SAN RAFFAELE/i, ssn: '02 2643 2643', lp: '02 2643 2643' },
  { match: /SAN PIO X/i, ssn: '02 6951 6000', lp: '02 6951 7000' },
  { match: /HUMANITAS/i, ssn: '02 8224 8282', lp: '02 8224 8224' },
  { match: /GALEAZZI/i, ssn: '02 87370500', lp: '02 87370505' },
  { match: /POLICLINICO SAN DONATO/i, ssn: '02 527741', lp: '02 527741' },
  { match: /MULTIMEDICA/i, ssn: '02 86878889', lp: '02 99961999' },
  { match: /ISTITUTO EUROPEO DI ONCOLOGIA/i, ssn: '02 57489 001', lp: '02 57489 001' },
  { match: /MONZINO/i, ssn: '02 58002391', lp: '02 58002999' },
  { match: /PALAZZOLO/i, ssn: '02 39702', lp: '02 39700' },
  { match: /SANTA MARIA NASCENTE/i, ssn: '02 403081', lp: '02 40308090' },

  // Cliniche e centri accreditati (EEPA)
  { match: /AFFIDEA.*MARTESANA/i, ssn: '02 95740803', lp: '02 95740803' },
  { match: /AFFIDEA.*MONTESANTO|POLIDIAGNOSTICO MONTESANTO/i, ssn: '02 9348171', lp: '02 9348171' },
  { match: /FISIOTERAPIA GIOIA/i, ssn: '02 67076584', lp: '02 67076584' },
  { match: /PIO ALBERGO TRIVULZIO/i, ssn: '02 40291', lp: '02 40291' },
  { match: /BELFIORE 5/i, ssn: '02 57601832', lp: '02 57601832' },
  { match: /C\.R\.P\. CENTRO RADIOLOGICO/i, ssn: '02 6126583', lp: '02 6126583' },
  { match: /CAMEDI/i, ssn: '02 29520264', lp: '02 29520264' },
  { match: /CANTONILAB/i, ssn: '02 68855807', lp: '02 68855807' },
  { match: /CASA DI CURA AMBROSIANA/i, ssn: '800 638 638 / 02 999599', lp: '02 458761' },
  { match: /CASA DI CURA IGEA/i, ssn: '02 70142555', lp: '02 70142555 / 02 48593400' },
  { match: /CASA DI CURA SAN GIOVANNI/i, ssn: '02 4047645', lp: '02 4047645 / 378 3022330' },
  { match: /VILLA ESPERIA/i, ssn: '02 3024141', lp: '02 3024141' },
  { match: /CASFEL/i, ssn: '0331 552401', lp: '0331 552401' },
  { match: /CEDAM BRESSO/i, ssn: '02 6195394', lp: '02 6195394' },
  { match: /CEDAM ITALIA/i, ssn: '02 76008410', lp: '02 76008410' },
  { match: /CEDAM QUARTO/i, ssn: '02 3558357', lp: '02 3558357' },
  { match: /FISIOKINESITERAPICO CONTI/i, ssn: '02 29000119', lp: '02 29000119 / 392 0003269' },
  { match: /LA MAGGIOLINA/i, ssn: '02 67071964', lp: '02 67071963' },
  { match: /LA SESTINA/i, ssn: '02 7389582', lp: '02 7389582' },
  { match: /METICA/i, ssn: '02 91084497', lp: '02 91084497' },
  { match: /GALLARATESE/i, ssn: '02 3086308', lp: '02 3086308' },
  { match: /RADIOLOGICO GALILEI/i, ssn: '02 4471524', lp: '02 4471524' },
  { match: /RENATO NESSI/i, ssn: '02 5279726', lp: '02 55600718' },
  { match: /CENTRO SERVIZI SANITARI/i, ssn: '02 2424133', lp: '02 2424133' },
  { match: /CLINICA POLISPECIALISTICA SAN CARLO/i, ssn: '02 990601 (tasto 3)', lp: '02 990601 (tasto 2)' },
  { match: /CRAGIF/i, ssn: '02 4459700', lp: '02 4459700' },
  { match: /CURE TRATTAMENTI RIABILITATIVI/i, ssn: '02 8252926', lp: '02 8252926 / 351 9834152' },
  { match: /CURIE SRL/i, ssn: '02 27321901', lp: '02 27321901' },
  { match: /DIAGNOFISIC/i, ssn: '02 5510667', lp: '02 5510667' },
  { match: /GIOVANNI TENCONI/i, ssn: '02 48000967', lp: '02 48000967' },
  { match: /ECOTERM/i, ssn: '02 6454121', lp: '02 6454121' },
  { match: /EUROMEDICA/i, ssn: '02 3451464', lp: '02 34934340' },
  { match: /OSPEDALE MARCHESI/i, ssn: '02 9531231', lp: '02 58126669' },
  { match: /MAUGERI.*CAMALDOLI|FONDAZIONE MAUGERI AMBULATORIO/i, ssn: '02 50725283', lp: '02 50725226' },
  { match: /MAUGERI/i, ssn: '02 43069511', lp: '02 43069511' },
  { match: /CENTRO CLINICO NEMO/i, ssn: '02 9143371', lp: '02 9143371' },
  { match: /INFANTE SRL/i, ssn: '02 99020415', lp: '02 99020415' },
  { match: /INTERMEDICA IMAGING/i, ssn: '02 463871', lp: '02 463871' },
  { match: /REDAELLI/i, ssn: '02 4131 5555 (tasto 1)', lp: '02 4131 5555 (tasto 2)' },
  { match: /CITTA' STUDI/i, ssn: '02 2393 3011', lp: '02 2393 2041' },
  { match: /STOMATOLOGICO ITALIANO/i, ssn: '02 541761', lp: '02 00620932' },
  { match: /KOUROS/i, ssn: '02 89400734', lp: '02 89400734' },
  { match: /LUIGI GRECO/i, ssn: '02 2895112', lp: '02 2846986' },
  { match: /MAISANO/i, ssn: '02 70102007', lp: '02 70102007' },
  { match: /BIANALISI/i, ssn: '02 4450950', lp: '02 4450950' },
  { match: /MEDICAL S\.A\.S\./i, ssn: '0331 459607', lp: '0331 459607' },
  { match: /MEDICALCENTER/i, ssn: '02 8135236', lp: '02 8135236' },
  { match: /PENTADENT/i, ssn: '02 22474119', lp: '02 24839442' },
  { match: /RICERCA DIAGNOSTICA SRL - CUSANO/i, ssn: '02 6193651', lp: '02 6193651' },
  { match: /RICERCA DIAGNOSTICA SRL - STUDIO DIAGNOSIS/i, ssn: '02 487901', lp: '340 8018587' },
  { match: /LOCATI/i, ssn: '02 55010172', lp: '02 55010172' },
  { match: /CARROCCIO/i, ssn: '0331 544422', lp: '0331 544422' },
  { match: /VERONESE/i, ssn: '02 67071138', lp: '02 67071138' },
  { match: /STUDIO PREDA/i, ssn: '02 2360460', lp: '02 26680415' },
  { match: /VIBIMEDICA/i, ssn: '02 6140345', lp: '02 6140345' },
  { match: /WELFARE ITALIA SOLARI/i, ssn: '02 4812884', lp: '800 000066' },
];

async function run() {
  const { data: rows, error } = await supabase.from('strutture').select('id, nome, asst');
  if (error) {
    console.error('Errore lettura strutture:', error.message);
    process.exit(1);
  }

  let updated = 0;
  const unmatched = [];
  for (const row of rows || []) {
    let phones = null;

    if (row.asst && ASST_PHONES[row.asst]) {
      phones = ASST_PHONES[row.asst];
      if (row.asst === 'ASST SANTI PAOLO E CARLO') {
        if (/SAN CARLO/i.test(row.nome)) phones = { ssn: '800 638 638 / 02 999599', lp: '02 4022 2034' };
        else if (/BELDILETTO/i.test(row.nome)) phones = { ssn: '800 638 638 / 02 999599', lp: '02 8184 3934' };
        else phones = { ssn: '800 638 638 / 02 999599', lp: '02 8184 4141' };
      }
    } else {
      const rule = EEPA_RULES.find(r => r.match.test(row.nome));
      if (rule) phones = { ssn: rule.ssn, lp: rule.lp };
    }

    if (phones) {
      const { error: upErr } = await supabase
        .from('strutture')
        .update({ telefono_ssn: phones.ssn, telefono_lp: phones.lp })
        .eq('id', row.id);
      if (upErr) {
        console.error(`Errore update id=${row.id}:`, upErr.message);
      } else {
        updated++;
      }
    } else {
      unmatched.push(`[${row.id}] ${row.nome}`);
    }
  }

  console.log(`Aggiornate ${updated} strutture su ${(rows || []).length}.`);
  if (unmatched.length) console.log('Non abbinate:', unmatched);
}

void run();
