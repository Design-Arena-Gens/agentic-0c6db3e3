'use client';

import { useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface Reservation {
  name: string;
  partySize: number;
  date: string;
  time: string;
  phone: string;
  email?: string;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! Welcome to our New York restaurant. I\'m your AI assistant. How can I help you today? Would you like to make a reservation?',
      timestamp: new Date(),
    },
  ]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [reservation, setReservation] = useState<Partial<Reservation>>({});
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        await processAudio(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setAudioChunks([]);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Unable to access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (audioBlob: Blob) => {
    setIsProcessing(true);

    try {
      // Convert audio to text using Web Speech API or send to backend
      const formData = new FormData();
      formData.append('audio', audioBlob);

      const transcriptResponse = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });

      const { transcript } = await transcriptResponse.json();

      if (transcript) {
        // Add user message
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: transcript, timestamp: new Date() },
        ]);

        // Get AI response
        const chatResponse = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [...messages, { role: 'user', content: transcript }],
            reservation,
          }),
        });

        const { response, updatedReservation, audioUrl } = await chatResponse.json();

        // Add assistant message
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: response, timestamp: new Date() },
        ]);

        if (updatedReservation) {
          setReservation(updatedReservation);
        }

        // Play audio response
        if (audioUrl) {
          const audio = new Audio(audioUrl);
          audio.play();
        }
      }
    } catch (error) {
      console.error('Error processing audio:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I had trouble processing that. Could you try again?',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = async (text: string) => {
    if (!text.trim() || isProcessing) return;

    setIsProcessing(true);

    // Add user message
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: text, timestamp: new Date() },
    ]);

    try {
      const chatResponse = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: text }],
          reservation,
        }),
      });

      const { response, updatedReservation, audioUrl } = await chatResponse.json();

      // Add assistant message
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: response, timestamp: new Date() },
      ]);

      if (updatedReservation) {
        setReservation(updatedReservation);
      }

      // Play audio response
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.play();
      }
    } catch (error) {
      console.error('Error:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            NYC Restaurant Reservations
          </h1>
          <p className="text-gray-300">AI Voice Assistant</p>
        </header>

        <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-6 mb-6">
          <div className="h-[500px] overflow-y-auto mb-4 space-y-4 pr-2">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-blue-500 text-white'
                      : 'bg-white/20 text-white'
                  }`}
                >
                  <p className="text-sm">{msg.content}</p>
                  <p className="text-xs opacity-70 mt-1">
                    {format(msg.timestamp, 'HH:mm')}
                  </p>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex justify-start">
                <div className="bg-white/20 text-white rounded-2xl px-4 py-3">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-white rounded-full animate-bounce delay-100"></div>
                    <div className="w-2 h-2 bg-white rounded-full animate-bounce delay-200"></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing}
              className={`flex-shrink-0 w-16 h-16 rounded-full flex items-center justify-center transition-all ${
                isRecording
                  ? 'bg-red-500 animate-pulse'
                  : 'bg-blue-500 hover:bg-blue-600'
              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <svg
                className="w-8 h-8 text-white"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                {isRecording ? (
                  <rect x="6" y="6" width="8" height="8" />
                ) : (
                  <path
                    fillRule="evenodd"
                    d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                    clipRule="evenodd"
                  />
                )}
              </svg>
            </button>

            <TextInput onSubmit={handleTextSubmit} disabled={isProcessing} />
          </div>
        </div>

        {Object.keys(reservation).length > 0 && (
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-6">
            <h2 className="text-xl font-bold text-white mb-4">
              Current Reservation Details
            </h2>
            <div className="grid grid-cols-2 gap-4 text-white">
              {reservation.name && (
                <div>
                  <p className="text-sm text-gray-300">Name</p>
                  <p className="font-semibold">{reservation.name}</p>
                </div>
              )}
              {reservation.partySize && (
                <div>
                  <p className="text-sm text-gray-300">Party Size</p>
                  <p className="font-semibold">{reservation.partySize}</p>
                </div>
              )}
              {reservation.date && (
                <div>
                  <p className="text-sm text-gray-300">Date</p>
                  <p className="font-semibold">{reservation.date}</p>
                </div>
              )}
              {reservation.time && (
                <div>
                  <p className="text-sm text-gray-300">Time</p>
                  <p className="font-semibold">{reservation.time}</p>
                </div>
              )}
              {reservation.phone && (
                <div>
                  <p className="text-sm text-gray-300">Phone</p>
                  <p className="font-semibold">{reservation.phone}</p>
                </div>
              )}
              {reservation.email && (
                <div>
                  <p className="text-sm text-gray-300">Email</p>
                  <p className="font-semibold">{reservation.email}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TextInput({
  onSubmit,
  disabled,
}: {
  onSubmit: (text: string) => void;
  disabled: boolean;
}) {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      onSubmit(text);
      setText('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        placeholder="Type your message..."
        className="w-full px-4 py-3 bg-white/20 text-white placeholder-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </form>
  );
}
