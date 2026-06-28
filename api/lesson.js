import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

const STAGES = [
  { id:1, name:'Explorer',        age:'Ages 10–12' },
  { id:2, name:'Investigator',    age:'Ages 12–14' },
  { id:3, name:'Junior Scientist',age:'Ages 14–16' },
  { id:4, name:'Pre-Med Scholar', age:'Ages 16–18' },
  { id:5, name:'Med School Ready',age:'University+' },
];

const LESSON_TOPICS = [
  // Stage 1
  ['How the heart pumps blood','What blood is made of','Why we have a pulse','How oxygen gets from lungs to blood','What doctors do every day','The 4 chambers of the heart','Why exercise helps the heart','How stethoscopes work','What causes a heartbeat sound','Blood types explained simply'],
  // Stage 2
  ['Coronary arteries and why they matter','How blood pressure is measured','What an ECG machine reads','Difference between arteries and veins','How the heart valves work','What is atherosclerosis','How the immune system fights infection','Basic chemistry of the body','What electrolytes do for the heart','Heart rate and what affects it'],
  // Stage 3
  ['Cardiac action potential','The renin-angiotensin system','How beta-blockers work','Pathophysiology of heart failure','What troponin tells us','Cardiac output and stroke volume','How statins reduce cholesterol','The coagulation cascade','Echocardiography basics','Hypertensive emergency management'],
  // Stage 4
  ['Advanced ECG interpretation','Interventional cardiology procedures','Pharmacology of ACE inhibitors','Heart failure with preserved EF','Canadian cardiovascular society guidelines','Cardiac catheterisation explained','Primary PCI for STEMI','Atrial fibrillation management','Cardiac biomarkers in depth','Preventive cardiology evidence'],
  // Stage 5
  ['Advanced haemodynamics','Inherited cardiac conditions','Cardiac imaging modalities','AI in cardiology diagnostics','Cardio-oncology overview','Clinical trial design in cardiology','Heart transplantation indications','Congenital heart disease in adults','Cardiac genetics and precision medicine','Future of regenerative cardiology'],
];

const ER_SCENARIOS = [
  // Stage 1 appropriate
  ['A 12-year-old faints during gym class','A teenager has a racing heart for 20 minutes','A child has an allergic reaction after eating peanuts','An elderly person collapses on a walk'],
  // Stage 2
  ['A 55-year-old has crushing chest pain radiating to his left arm','A patient has dangerously high blood pressure with a headache','A young athlete collapses during a marathon','A patient has shortness of breath and swollen ankles'],
  // Stage 3
  ['A 60-year-old has an inferior STEMI confirmed by ECG','A post-operative patient develops atrial fibrillation','A patient with heart failure has worsening kidney function','A diabetic patient has a silent myocardial infarction'],
  // Stage 4
  ['A STEMI patient needs door-to-balloon under 90 minutes','A patient with VT is haemodynamically unstable','A hypertrophic cardiomyopathy patient collapses at sport','Complex management of cardiogenic shock'],
  // Stage 5
  ['Cardiac arrest with refractory ventricular fibrillation','Managing a patient with multiple valve disease','Post-heart transplant rejection management','Complex inherited arrhythmia in a family'],
];

async function generateWithClaude(prompt, systemMsg) {
  // Retry up to 3 times for reliability
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 1200,
          system: systemMsg,
          messages: [{ role: 'user', content: prompt }]
        })
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);

      let raw = (data.content?.[0]?.text || '').trim();
      // Aggressively extract JSON
      raw = raw.replace(/^[\s\S]*?(\{)/,'$1').replace(/\}[\s\S]*$/,'}');
      const parsed = JSON.parse(raw);
      return parsed;
    } catch (err) {
      console.error(`Attempt ${attempt} failed:`, err.message);
      if (attempt === 3) throw err;
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

async function generateLesson(date, stageId, age) {
  const stage = STAGES[Math.min(stageId - 1, STAGES.length - 1)];
  const topics = LESSON_TOPICS[Math.min(stageId - 1, LESSON_TOPICS.length - 1)];
  // Pick topic by date — deterministic, different each day, cycles through all topics
  const dateNum = parseInt(date.replace(/-/g, ''));
  const topic = topics[dateNum % topics.length];

  const systemMsg = `You create structured 3-phase medical lessons for Malik, ${age} years old, Ontario Canada, aspiring cardiologist, Stage ${stageId}: ${stage.name} (${stage.age}).

RETURN ONLY VALID JSON. No markdown. No backticks. No explanation text. Start your response with { and end with }.

Schema:
{"title":"lesson title","icon":"single emoji","topic":"${topic}","learn":{"heading":"engaging heading","body":"plain text max 100 words, use \\n for line breaks, **word** for bold terms","analogy":"start with 💡 then a relatable everyday analogy","fact":"one surprising numbered fact"},"practice":{"question":"question testing the core concept","options":["option text","option text","option text","option text"],"answer":0,"hint":"one helpful hint","explanation":"1-2 encouraging sentences explaining why the correct answer is right"},"test":{"question":"different angle question testing application","options":["option text","option text","option text","option text"],"answer":0,"explanation":"1-2 clear sentences"}}

CRITICAL RULES:
- answer is the 0-based INDEX of the correct option in the options array
- Options must have NO letter prefixes (no A) B) C) D))
- Language level for age ${age}: ${age<=11?'very simple, fun analogies, emojis ok':age<=13?'medical terms with plain-English brackets':age<=15?'proper medical vocabulary':age<=17?'near university level':'full medical school level'}
- Make practice and test questions test DIFFERENT aspects of the topic
- Both questions must have exactly ONE clearly correct answer`;

  return await generateWithClaude(`Create the complete lesson about: ${topic}`, systemMsg);
}

async function generateERCase(date, stageId, age) {
  const stage = STAGES[Math.min(stageId - 1, STAGES.length - 1)];
  const scenarios = ER_SCENARIOS[Math.min(stageId - 1, ER_SCENARIOS.length - 1)];
  const dateNum = parseInt(date.replace(/-/g, ''));
  const scenario = scenarios[dateNum % scenarios.length];

  const systemMsg = `You create Ontario hospital emergency room cases for Malik, ${age} years old, aspiring cardiologist, Stage ${stageId}: ${stage.name}.

RETURN ONLY VALID JSON. No markdown. No backticks. Start your response with { and end with }.

Schema:
{"title":"case title","icon":"single emoji","scenario":"2-3 sentences setting the scene at a real Ontario hospital (SickKids, Sunnybrook, CHEO, Hamilton Health Sciences, etc.)","vitals":[{"l":"label","v":"value"},{"l":"label","v":"value"},{"l":"label","v":"value"},{"l":"label","v":"value"},{"l":"label","v":"value"}],"steps":[{"question":"clinical decision question","choices":[{"t":"choice text","ok":false,"exp":"why this is wrong — 1 sentence"},{"t":"choice text","ok":true,"exp":"why this is RIGHT — 2 sentences, educational"},{"t":"choice text","ok":false,"exp":"why this is wrong — 1 sentence"},{"t":"choice text","ok":false,"exp":"why this is wrong — 1 sentence"}]},{"question":"follow-up management question","choices":[{"t":"choice text","ok":false,"exp":"brief explanation"},{"t":"choice text","ok":false,"exp":"brief explanation"},{"t":"choice text","ok":true,"exp":"correct — 2 educational sentences"},{"t":"choice text","ok":false,"exp":"brief explanation"}]}],"debrief":"3-4 sentences: what a real Ontario cardiologist would do, key learning points, relevant Canadian guideline or hospital protocol"}

CRITICAL: Each step must have exactly ONE choice with ok:true. Shuffle which index is correct — don't always make it the second option. Age-appropriate for ${age} year old.`;

  return await generateWithClaude(`Create a multi-step ER case about: ${scenario}`, systemMsg);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const { date, stageId = '1', age = '11', force = 'false' } = req.query;
  if (!date) return res.status(400).json({ error: 'date required (YYYY-MM-DD)' });

  try {
    // Check cache first
    if (force !== 'true') {
      const { data: cached } = await supabase
        .from('drjunior_daily')
        .select('lesson, er_case')
        .eq('date', date)
        .single();

      if (cached?.lesson?.title && cached?.er_case?.title) {
        return res.json({ lesson: cached.lesson, erCase: cached.er_case, cached: true });
      }
    }

    const sid = parseInt(stageId);
    const ag = parseInt(age);

    // Generate both in parallel
    const [lesson, erCase] = await Promise.all([
      generateLesson(date, sid, ag),
      generateERCase(date, sid, ag)
    ]);

    // Validate
    if (!lesson?.learn || !lesson?.practice || !lesson?.test) {
      throw new Error('Lesson generation incomplete — please try again');
    }
    if (!erCase?.steps || !Array.isArray(erCase.steps)) {
      throw new Error('ER case generation incomplete — please try again');
    }

    // Cache in Supabase
    await supabase.from('drjunior_daily').upsert({
      date,
      lesson,
      er_case: erCase,
      stage_id: sid,
      created_at: new Date().toISOString()
    });

    return res.json({ lesson, erCase, cached: false });
  } catch (err) {
    console.error('Lesson generation error:', err);
    return res.status(500).json({ error: err.message || 'Generation failed' });
  }
}
