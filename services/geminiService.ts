
import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";

/**
 * 分析动作并生成解读
 */
export const analyzeMovementAndRead = async (
  question: string,
  frames: string[], 
  spreadType: string
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [
      {
        parts: [
          { text: `用户的问题是: "${question}"。以下是用户抽牌过程的视频关键帧。
          请仔细分析用户的动作轨迹与节奏。决定抽取的牌及其正逆位。` },
          ...frames.slice(-6).map(frame => ({
            inlineData: {
              data: frame.split(',')[1],
              mimeType: 'image/jpeg'
            }
          })),
          { text: `牌阵要求: ${spreadType}` }
        ]
      }
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.8,
    }
  });

  return response.text || "命运之镜暂时模糊，请再次尝试。";
};

/**
 * 将用户照片转换为动漫风格
 */
export const generateAnimeVision = async (frameBase64: string): Promise<string | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: frameBase64.split(',')[1],
              mimeType: 'image/jpeg',
            },
          },
          {
            text: 'Transform this person and their hand gesture into a mysterious, high-quality anime-style tarot seeker. Use a Studio Ghibli meets Cyberpunk aesthetic. The person should look ethereal, surrounded by mystical particles. Maintain the same hand gesture position.',
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Anime transformation failed:", error);
    return null;
  }
};
