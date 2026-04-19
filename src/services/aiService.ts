import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export interface NoteInsight {
  summary: string;
  tags: string[];
  suggestedTopic: string;
  keyPoints: string[];
  complexity: 'Basic' | 'Intermediate' | 'Advanced';
}

export async function generateNoteInsight(content: string, type: 'text' | 'image' | 'pdf' | 'audio'): Promise<NoteInsight> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Analyze the following ${type} content and provide:
    1. A concise summary.
    2. 3-5 relevant tags.
    3. A suggested topic name (one or two words).
    4. 5 key points for quick learning.
    5. Complexity level: Basic, Intermediate, or Advanced.
    
    Content:
    ${content}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedTopic: { type: Type.STRING },
          keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          complexity: { type: Type.STRING, enum: ["Basic", "Intermediate", "Advanced"] }
        },
        required: ["summary", "tags", "suggestedTopic", "keyPoints", "complexity"]
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

export async function generateFlashcards(noteContent: string): Promise<{ question: string; answer: string }[]> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Generate 5 flashcards strictly based on the provided content. 
    Focus on key definitions, core concepts, and important details.
    Each card should have a clear question and a concise, accurate answer.
    
    Content:
    ${noteContent}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            answer: { type: Type.STRING }
          },
          required: ["question", "answer"]
        }
      }
    }
  });

  return JSON.parse(response.text || '[]');
}

export async function chatWithNotes(query: string, context: string): Promise<string> {
  const model = "gemini-3-flash-preview";
  
  const response = await ai.models.generateContent({
    model,
    contents: `
      You are a Smart Knowledge Assistant. Use the provided context to answer the user's question accurately.
      If the answer is not in the context, say you don't know based on the documents, but try to offer related insights.
      
      Context:
      ${context}
      
      User Question:
      ${query}
    `
  });

  return response.text || "I'm sorry, I couldn't process that.";
}

export interface StudyPathStep {
  title: string;
  description: string;
  type: 'review' | 'quiz' | 'read';
  noteId?: string;
  topic?: string;
  reason: string;
}

export interface StudyPath {
  currentFocus: string;
  path: StudyPathStep[];
  estimatedTime: string;
}

export async function generateStudyPath(notes: any[], goals: string, recentActivity: any[]): Promise<StudyPath> {
  const model = "gemini-3-flash-preview";

  const prompt = `
    Based on the user's study goals, existing knowledge base (notes), and recent activity, generate a personalized study path for today.
    
    User Goals: ${goals}
    Number of Notes: ${notes.length}
    Recent Activity Count: ${recentActivity.length}
    
    Notes Summary: ${notes.slice(0, 10).map(n => n.title).join(', ')}
    
    Provide a structured path with 3-5 steps. Each step should recommend reviewing a specific note, taking a quiz on a topic, or reading a related area.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          currentFocus: { type: Type.STRING },
          path: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                type: { type: Type.STRING, enum: ["review", "quiz", "read"] },
                noteId: { type: Type.STRING },
                topic: { type: Type.STRING },
                reason: { type: Type.STRING }
              },
              required: ["title", "description", "type", "reason"]
            }
          },
          estimatedTime: { type: Type.STRING }
        },
        required: ["currentFocus", "path", "estimatedTime"]
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

export async function summarizeNote(content: string): Promise<string> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Provide a detailed, structured summary of the following content. 
    Focus on key arguments, supporting evidence, and main conclusions.
    The summary should be comprehensive yet elegant.
    
    Content:
    ${content}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt
  });

  return response.text || "Summary generation failed.";
}
