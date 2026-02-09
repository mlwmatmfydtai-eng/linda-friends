
import { GoogleGenAI, GenerateContentResponse, Type, Modality } from "@google/genai";
import { Language } from "../types";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const chatWithCharacter = async (
  characterName: string,
  userMessage: string,
  history: { role: 'user' | 'model', parts: { text: string }[] }[],
  lang: Language = 'en'
): Promise<string> => {
  const ai = getAI();
  const langText = lang === 'ar' ? 'Arabic' : 'English';
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [
      ...history,
      { role: 'user', parts: [{ text: userMessage }] }
    ],
    config: {
      systemInstruction: `You are a friendly, encouraging AI character named ${characterName} for children. 
      Your goal is to help them with their studies. 
      Keep your responses short (1-2 sentences), fun, and full of emojis. 
      ALWAYS respond in ${langText}.
      If the child answers a question you asked previously about their photo, praise them and encourage more learning.
      If they haven't uploaded a photo recently, remind them that showing you their work is a great way to earn stars!`,
      temperature: 0.8,
    },
  });
  return response.text || (lang === 'ar' ? "أوه، لقد تشتت انتباهي! هل يمكنك قول ذلك مرة أخرى؟" : "Oops, I got distracted! Can you say that again?");
};

export const generateSpeech = async (
  text: string,
  voiceName: string
): Promise<string | undefined> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say cheerfully and engagingly for a child: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  } catch (e) {
    console.error("Speech generation failed", e);
    return undefined;
  }
};

export interface VerificationResult {
  success: boolean;
  feedback: string;
  hasText: boolean;
  questions?: string[];
  topic?: string;
}

export const verifyTask = async (
  taskDescription: string,
  imageBase64: string,
  lang: Language = 'en'
): Promise<VerificationResult> => {
  const ai = getAI();
  const langText = lang === 'ar' ? 'Arabic' : 'English';
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { text: `The user says they are doing this task: "${taskDescription}". 
          1. Analyze the attached image for visible effort.
          2. IF there is text on a page (like a book or homework), read it.
          3. Generate 1 simple, fun question based on that text to see if the child understood what they were reading/writing.
          4. If it's just a drawing or non-text task, don't provide questions.
          Respond in JSON format. Provide the feedback and questions in ${langText}.` },
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageBase64,
          },
        },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          success: { type: Type.BOOLEAN, description: "Whether the image confirms the task." },
          feedback: { type: Type.STRING, description: "A friendly comment about what you see." },
          hasText: { type: Type.BOOLEAN, description: "Whether educational text was found." },
          questions: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "1-2 simple questions based on the text found in the image." 
          },
          topic: { type: Type.STRING, description: "The main subject of the text (e.g. Planets, Addition, Animals)." }
        },
        required: ["success", "feedback", "hasText"]
      }
    },
  });

  try {
    return JSON.parse(response.text || '{"success": false, "feedback": "...", "hasText": false}');
  } catch (e) {
    return { success: false, feedback: lang === 'ar' ? "عيني مشوشة قليلاً، حاول مرة أخرى!" : "My eyes are a bit blurry, try again!", hasText: false };
  }
}

/** PCM Decoding Utilities **/

export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
