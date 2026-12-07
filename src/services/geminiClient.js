/**
 * Estrazione strutturata di una bolletta PDF tramite Google Gemini REST API
 * direttamente dal browser (modello gemini-4-hydrogen, thinkingLevel: "low").
 */

const MODEL_NAME = 'gemini-4-hydrogen';

const BILL_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    file_origine: { type: 'STRING' },
    utenza: { type: 'STRING', enum: ['luce', 'gas'] },
    fornitore: { type: 'STRING' },
    tipo_tariffa: {
      type: 'STRING',
      enum: ['Fisso', 'Variabile', 'Tutelato', 'Altro'],
    },
    periodo_inizio: { type: 'STRING' },
    periodo_fine: { type: 'STRING' },
    mesi_fatturati: { type: 'INTEGER' },
    consumo_totale: { type: 'NUMBER' },
    consumo_f1: { type: 'NUMBER', nullable: true },
    consumo_f2: { type: 'NUMBER', nullable: true },
    consumo_f3: { type: 'NUMBER', nullable: true },
    spesa_totale: { type: 'NUMBER' },
    spesa_materia_energia: { type: 'NUMBER' },
    spesa_trasporto_oneri: { type: 'NUMBER' },
    imposte_iva: { type: 'NUMBER' },
    note_anomalia: { type: 'STRING', nullable: true },
  },
  required: [
    'file_origine',
    'utenza',
    'fornitore',
    'tipo_tariffa',
    'periodo_inizio',
    'periodo_fine',
    'mesi_fatturati',
    'consumo_totale',
    'spesa_totale',
    'spesa_materia_energia',
    'spesa_trasporto_oneri',
    'imposte_iva',
  ],
};

function buildPrompt(filename) {
  return `
Sei un analista esperto di bollette italiane di energia elettrica e gas naturale.
Analizza attentamente il PDF allegato ed estrai i dati richiesti nello schema JSON.

Regole rigorose:
1. file_origine: imposta esattamente "${filename}".
2. utenza: "luce" per energia elettrica, "gas" per gas naturale.
3. fornitore: normalizza il nome commerciale principale (es. "Enel Energia", "Octopus Energy", "ENI Plenitude", "Sorgenia", "A2A", "Gas Sales").
4. tipo_tariffa: scegli tra "Fisso", "Variabile", "Tutelato", "Altro".
5. periodo_inizio e periodo_fine: sempre in formato YYYY-MM-DD.
6. mesi_fatturati: intero (es. 1 se mensile, 2 se bimestrale).
7. consumo_totale: kWh (luce) o Smc (gas), consumo netto reale fatturato.
8. consumo_f1, consumo_f2, consumo_f3: solo per luce, sempre null per gas.
9. spesa_totale: importo totale in euro IVA inclusa, escludendo eventuale Canone RAI e depositi cauzionali.
10. spesa_materia_energia: componente materia energia/gas (0.0 se assente).
11. spesa_trasporto_oneri: somma trasporto/gestione contatore + oneri di sistema.
12. imposte_iva: accise + addizionali + IVA.
13. note_anomalia: segnala conguagli, storni, bonus sociali, canone RAI scorporato o dati poco chiari; altrimenti null.
`.trim();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Errore nella lettura del file PDF.'));
    reader.readAsDataURL(file);
  });
}

export async function extractBillFromPdfBrowser(file, apiKey) {
  if (!apiKey) {
    throw new Error('Chiave API Gemini mancante. Configurala nelle impostazioni.');
  }

  const base64Data = await fileToBase64(file);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              inline_data: {
                mime_type: 'application/pdf',
                data: base64Data,
              },
            },
            { text: buildPrompt(file.name) },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: BILL_RESPONSE_SCHEMA,
        thinkingConfig: {
          thinkingLevel: 'low',
        },
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Errore Gemini API (${response.status}): ${errText.slice(0, 220)}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Risposta vuota da Gemini durante la lettura del PDF.');
  }

  const parsed = JSON.parse(text);
  parsed.file_origine = file.name;
  if (parsed.utenza === 'gas') {
    parsed.consumo_f1 = null;
    parsed.consumo_f2 = null;
    parsed.consumo_f3 = null;
  }
  return parsed;
}

