import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env: Record<string, string> = {};
for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const idx = line.indexOf('=');
  if (idx > 0) env[line.slice(0, idx)] = line.slice(idx + 1).replace(/^"|"$/g, '');
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

// Mappatura recapiti ufficiali SSN & Libera Professione (LP / Privato)
const ASST_PHONES: Record<string, { ssn: string; lp: string | null }> = {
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

const EEPA_RULES: Array<{ match: RegExp; ssn: string; lp: string }> = [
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
];

async function run() {
  const { data: rows, error } = await supabase.from('strutture').select('id, nome, asst');
  if (error) {
    console.error('Errore lettura strutture:', error.message);
    process.exit(1);
  }

  let updated = 0;
  for (const row of rows || []) {
    let phones: { ssn: string; lp: string | null } | null = null;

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
        if (upErr.message.includes('telefono_ssn')) {
          console.error('Esegui prima supabase-phones-migration.sql su Supabase SQL Editor!');
          process.exit(1);
        }
      } else {
        updated++;
      }
    }
  }

  console.log(`Aggiornate ${updated} strutture su ${(rows || []).length}.`);
}

void run();
