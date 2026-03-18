// ClouDNext TTS Webhook Server
// Converts AI text responses to audio via ElevenLabs

const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cors()); // Allow requests from Chrome extension

const PORT = process.env.PORT || 3000;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

// Default voice: "Rachel" (natural, professional Portuguese-compatible)
// You can change this to any ElevenLabs voice ID
const DEFAULT_VOICE_ID = process.env.VOICE_ID || '21m00Tcm4TlvDq8ikWAM';

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'ClouDNext TTS Webhook' });
});

// POST /tts
// Body: { text: string, voiceId?: string }
// Response: { audioBase64: string, mimeType: "audio/mpeg" }
app.post('/tts', async (req, res) => {
  const { text, voiceId } = req.body;

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'Campo "text" é obrigatório.' });
  }

  if (!ELEVENLABS_API_KEY) {
    return res.status(500).json({ error: 'ELEVENLABS_API_KEY não configurada no servidor.' });
  }

  const voice = voiceId || DEFAULT_VOICE_ID;
  const cleanText = text.trim().slice(0, 2500); // ElevenLabs free tier limit

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voice}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': ELEVENLABS_API_KEY,
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: 'eleven_multilingual_v2', // supports Portuguese
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.error('ElevenLabs error:', errData);
      return res.status(response.status).json({
        error: errData?.detail?.message || `ElevenLabs error ${response.status}`,
      });
    }

    // Convert audio buffer to base64
    const arrayBuffer = await response.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuffer).toString('base64');

    res.json({
      audioBase64,
      mimeType: 'audio/mpeg',
      filename: 'audio.mp3',
    });
  } catch (err) {
    console.error('TTS request failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`ClouDNext TTS server running on port ${PORT}`);
});
