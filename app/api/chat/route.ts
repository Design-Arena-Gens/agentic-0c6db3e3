import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'demo-mode',
});

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface Reservation {
  name?: string;
  partySize?: number;
  date?: string;
  time?: string;
  phone?: string;
  email?: string;
}

export async function POST(request: NextRequest) {
  try {
    const { messages, reservation } = await request.json();

    const systemPrompt = `You are a friendly and professional AI voice assistant for a fine dining restaurant in New York City. Your role is to help customers make reservations.

Restaurant Information:
- Name: The Manhattan Bistro
- Location: Upper West Side, New York City
- Hours: Tuesday-Sunday, 5:00 PM - 11:00 PM (Closed Mondays)
- Cuisine: Contemporary American with French influences
- Dress Code: Smart casual

Your tasks:
1. Greet customers warmly
2. Collect reservation information:
   - Name (full name)
   - Party size (number of guests)
   - Date (validate it's not Monday, and restaurant is open)
   - Time (between 5:00 PM - 9:30 PM for last seating)
   - Phone number
   - Email (optional)
3. Confirm all details before finalizing
4. Provide helpful suggestions for special occasions
5. Answer questions about the restaurant

Current reservation progress: ${JSON.stringify(reservation || {})}

Guidelines:
- Be conversational and natural
- Ask for one piece of information at a time
- Validate dates and times
- Confirm the reservation details before finalizing
- Be helpful with dietary restrictions and special requests
- Keep responses concise and friendly

If all information is collected (name, party size, date, time, phone), confirm the reservation and provide a confirmation message.`;

    const conversationMessages: Message[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m: Message) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    // In demo mode without API key
    if (!process.env.OPENAI_API_KEY) {
      const lastUserMessage = messages[messages.length - 1]?.content.toLowerCase() || '';
      let demoResponse = '';
      let updatedReservation = { ...reservation };

      if (lastUserMessage.includes('reservation') || lastUserMessage.includes('book')) {
        demoResponse = "Great! I'd be happy to help you make a reservation. May I have your name, please?";
      } else if (!reservation?.name && lastUserMessage.length > 2) {
        updatedReservation.name = lastUserMessage;
        demoResponse = `Thank you, ${lastUserMessage}! How many guests will be joining you?`;
      } else if (!reservation?.partySize) {
        const size = parseInt(lastUserMessage);
        if (!isNaN(size)) {
          updatedReservation.partySize = size;
          demoResponse = `Perfect, a table for ${size}. What date would you like to dine with us?`;
        } else {
          demoResponse = "I didn't catch the number of guests. How many people will be dining?";
        }
      } else if (!reservation?.date) {
        updatedReservation.date = lastUserMessage;
        demoResponse = `Excellent! And what time would you prefer? We're open from 5:00 PM to 9:30 PM.`;
      } else if (!reservation?.time) {
        updatedReservation.time = lastUserMessage;
        demoResponse = `Great! Finally, may I have your phone number for the reservation?`;
      } else if (!reservation?.phone) {
        updatedReservation.phone = lastUserMessage;
        demoResponse = `Perfect! Let me confirm your reservation:\n\nName: ${updatedReservation.name}\nParty Size: ${updatedReservation.partySize}\nDate: ${updatedReservation.date}\nTime: ${updatedReservation.time}\nPhone: ${updatedReservation.phone}\n\nYour reservation is confirmed! We look forward to seeing you at The Manhattan Bistro. Is there anything else I can help you with?`;
      } else {
        demoResponse = "Your reservation is all set! Is there anything else you'd like to know about our restaurant?";
      }

      return NextResponse.json({
        response: demoResponse,
        updatedReservation,
        audioUrl: null,
      });
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: conversationMessages,
      temperature: 0.7,
      max_tokens: 300,
    });

    const assistantResponse = completion.choices[0].message.content || '';

    // Extract reservation information from the conversation
    const updatedReservation = extractReservationInfo(
      assistantResponse,
      messages[messages.length - 1]?.content || '',
      reservation
    );

    // Generate speech
    let audioUrl = null;
    try {
      const mp3Response = await openai.audio.speech.create({
        model: 'tts-1',
        voice: 'nova',
        input: assistantResponse,
      });

      const buffer = Buffer.from(await mp3Response.arrayBuffer());
      const base64Audio = buffer.toString('base64');
      audioUrl = `data:audio/mpeg;base64,${base64Audio}`;
    } catch (error) {
      console.error('TTS error:', error);
    }

    return NextResponse.json({
      response: assistantResponse,
      updatedReservation,
      audioUrl,
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    );
  }
}

function extractReservationInfo(
  assistantResponse: string,
  userMessage: string,
  currentReservation: Reservation
): Reservation {
  const updated = { ...currentReservation };

  // Simple extraction logic
  const lowerUser = userMessage.toLowerCase();

  // Extract party size
  const numberMatch = userMessage.match(/\b(\d+)\b/);
  if (numberMatch && !updated.partySize && (lowerUser.includes('people') || lowerUser.includes('person') || lowerUser.includes('guest'))) {
    updated.partySize = parseInt(numberMatch[1]);
  }

  // Extract phone number
  const phoneMatch = userMessage.match(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/);
  if (phoneMatch && !updated.phone) {
    updated.phone = phoneMatch[0];
  }

  // Extract email
  const emailMatch = userMessage.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/);
  if (emailMatch && !updated.email) {
    updated.email = emailMatch[0];
  }

  return updated;
}
