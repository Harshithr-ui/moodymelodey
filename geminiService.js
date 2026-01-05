import { GoogleGenAI, Type } from "@google/genai";
import { Emotion } from "./types";
import { GEMINI_API_KEY } from "./config";

const apiKey = GEMINI_API_KEY;

// JSON Schema for the response
const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    emotion: {
      type: Type.STRING,
      enum: [
        Emotion.HAPPY,
        Emotion.SAD,
        Emotion.ANGER,
        Emotion.SURPRISE,
        Emotion.NEUTRAL
      ],
      description: "The dominant emotion detected in the face."
    },
    face_box: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: "Bounding box of the face [ymin, xmin, ymax, xmax] normalized to 0-1000."
    },
    recommended_playlist: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "A creative title for the playlist based on the mood." },
        description: { type: Type.STRING, description: "Short description of why these songs were chosen." },
        songs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              artist: { type: Type.STRING }
            }
          },
          description: "List of 4-5 songs matching the mood."
        }
      },
      required: ["title", "description", "songs"]
    }
  },
  required: ["emotion", "face_box", "recommended_playlist"]
};

let genAI = null;

const getGenAI = () => {
  if (!genAI && apiKey) {
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
};

export const analyzeEmotion = async (base64Image, language = 'English') => {
  const ai = getGenAI();
  if (!ai) {
    throw new Error("API Key not found or invalid.");
  }

  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, "");

  console.log('Sending image to Gemini API...');

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: {
        parts: [
          {
            inlineData: {
              data: cleanBase64,
              mimeType: "image/jpeg"
            }
          },
          {
            text: `Carefully analyze the face in this image. Detect the dominant emotion from the facial expression and provide the bounding box coordinates of the face. Based on the detected emotion, recommend a music playlist with 4-5 songs primarily in ${language}. Make sure to identify a clear face and emotion.`
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        systemInstruction: `You are an expert emotion detector and music curator. Analyze facial expressions carefully to detect emotions accurately. Be precise with bounding boxes (normalized 0-1000). Recommend real, popular ${language} songs available on Spotify that match the detected mood.`,
        temperature: 0.4,
        maxOutputTokens: 2048
      }
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      console.log('Gemini response:', data);
      
      // Validate response
      if (!data.emotion || !data.face_box || !data.recommended_playlist) {
        throw new Error("Invalid response structure from API");
      }
      
      return data;
    } else {
      throw new Error("No response text from Gemini.");
    }
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    
    // Provide more specific error messages
    if (error.message?.includes('API key')) {
      throw new Error("Invalid API key. Please check your Gemini API key.");
    } else if (error.message?.includes('quota')) {
      throw new Error("API quota exceeded. Please try again later.");
    } else if (error.message?.includes('network') || error.message?.includes('fetch')) {
      throw new Error("Network error. Please check your internet connection.");
    }
    
    throw error;
  }
};
