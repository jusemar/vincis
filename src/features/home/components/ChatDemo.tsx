import { useRef, useState, useEffect } from 'react';
import { motion, useInView } from 'framer-motion';
import { MessageCircle, Send, Bot, User, CheckCheck, Pause, Play } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'support';
  text: string;
  isTyping?: boolean;
  timestamp?: string;
}

interface ChatConversation {
  cliente: string;
  mensagens: ChatMessage[];
}

// Cinco atendimentos exibidos em sequência no monitor; cada um com seu cliente.
const chatConversations: ChatConversation[] = [
  {
    cliente: 'Ana Souza',
    mensagens: [
      {
        id: 'c1-1',
        sender: 'user',
        text: 'Boa tarde! Tenho uma empresa do Simples Nacional e estou procurando um novo contador. Quanto custa a contabilidade mensal?',
        isTyping: true,
        timestamp: '14:02',
      },
      {
        id: 'c1-2',
        sender: 'support',
        text: 'Boa tarde, Ana! Tudo bem? Que bom ter você aqui! Você pode consultar os valores da contabilidade mensal no nosso menu Preços: https://vincis.com.br/precos.',
        isTyping: true,
        timestamp: '14:03',
      },
      {
        id: 'c1-3',
        sender: 'user',
        text: 'Mas como faço para encontrar um contador?',
        isTyping: true,
        timestamp: '14:04',
      },
      {
        id: 'c1-4',
        sender: 'support',
        text: 'Você pode acessar nosso menu Profissionais e enviar sua dúvida aos contadores disponíveis na plataforma. Se preferir, pode conhecer o perfil de cada profissional e conversar diretamente com aquele que mais lhe agradar.',
        isTyping: true,
        timestamp: '14:05',
      },
      {
        id: 'c1-5',
        sender: 'user',
        text: 'E se eu não gostar do atendimento do contador que contratar?',
        isTyping: true,
        timestamp: '14:06',
      },
      {
        id: 'c1-6',
        sender: 'support',
        text: 'Essa é uma das vantagens da Vincis, Ana! Você pode trocar de contador sem precisar sair da plataforma.',
        isTyping: true,
        timestamp: '14:07',
      },
      {
        id: 'c1-7',
        sender: 'support',
        text: 'Por favor, leia esta página. Ela vai ajudar você a compreender melhor como funciona: https://vincis.com.br/diferencial-trocar-interno.',
        isTyping: true,
        timestamp: '14:07',
      },
      {
        id: 'c1-8',
        sender: 'support',
        text: 'Qualquer dúvida, por favor, me chame. Será um prazer ajudar você!',
        isTyping: true,
        timestamp: '14:07',
      },
    ],
  },
  {
    cliente: 'Carlos Oliveira',
    mensagens: [
      {
        id: 'c2-1',
        sender: 'user',
        text: 'Olá! Sou MEI e estou com algumas declarações atrasadas. Vocês conseguem me ajudar?',
        isTyping: true,
        timestamp: '09:15',
      },
      {
        id: 'c2-2',
        sender: 'support',
        text: 'Olá, Carlos! Tudo bem com você? Claro que podemos ajudar! Temos profissionais que podem analisar a situação do seu MEI e orientar você sobre o que precisa ser regularizado.',
        isTyping: true,
        timestamp: '09:16',
      },
      {
        id: 'c2-3',
        sender: 'user',
        text: 'Mas eu preciso contratar uma contabilidade mensal para resolver isso?',
        isTyping: true,
        timestamp: '09:17',
      },
      {
        id: 'c2-4',
        sender: 'support',
        text: 'Não precisa, Carlos! Na Vincis você pode contratar apenas o serviço de que necessita, sem assumir uma mensalidade.',
        isTyping: true,
        timestamp: '09:18',
      },
      {
        id: 'c2-5',
        sender: 'support',
        text: 'Temos uma página que explica um pouco mais sobre a regularização do MEI: https://vincis.com.br/servico-mei.',
        isTyping: true,
        timestamp: '09:18',
      },
      {
        id: 'c2-6',
        sender: 'user',
        text: 'Legal! E como faço para conversar com alguém?',
        isTyping: true,
        timestamp: '09:19',
      },
      {
        id: 'c2-7',
        sender: 'support',
        text: 'No menu Profissionais, você pode enviar sua dúvida aos profissionais da categoria desejada ou conversar diretamente com um profissional específico. Assim, poderá explicar sua situação e avaliar as propostas que receber.',
        isTyping: true,
        timestamp: '09:20',
      },
      {
        id: 'c2-8',
        sender: 'user',
        text: 'Entendi. Muito obrigado pela atenção!',
        isTyping: true,
        timestamp: '09:21',
      },
      {
        id: 'c2-9',
        sender: 'support',
        text: 'Eu que agradeço, Carlos! Espero que consiga resolver tudo. Se precisar de mais alguma orientação, estou à disposição!',
        isTyping: true,
        timestamp: '09:22',
      },
    ],
  },
  {
    cliente: 'Mariana Costa',
    mensagens: [
      {
        id: 'c3-1',
        sender: 'user',
        text: 'Olá! Preciso de um advogado para analisar um contrato antes de assinar. Vocês oferecem esse serviço?',
        isTyping: true,
        timestamp: '10:30',
      },
      {
        id: 'c3-2',
        sender: 'support',
        text: 'Olá, Mariana! Tudo bem? Na Vincis temos advogados que podem auxiliar você nesse tipo de situação. É muito importante esclarecer suas dúvidas antes de assinar um contrato.',
        isTyping: true,
        timestamp: '10:31',
      },
      {
        id: 'c3-3',
        sender: 'user',
        text: 'Como faço para conversar com um advogado?',
        isTyping: true,
        timestamp: '10:32',
      },
      {
        id: 'c3-4',
        sender: 'support',
        text: 'Você pode acessar o menu Profissionais e selecionar a categoria Advogado. Lá, poderá enviar sua dúvida aos advogados da plataforma ou, se preferir, escolher um profissional específico após conhecer seu perfil.',
        isTyping: true,
        timestamp: '10:33',
      },
      {
        id: 'c3-5',
        sender: 'user',
        text: 'Posso marcar uma consulta online com ele?',
        isTyping: true,
        timestamp: '10:34',
      },
      {
        id: 'c3-6',
        sender: 'support',
        text: 'Sim, Mariana! Você também pode consultar a disponibilidade de agendamento no perfil do advogado. A escolha do profissional é sempre sua.',
        isTyping: true,
        timestamp: '10:35',
      },
      {
        id: 'c3-7',
        sender: 'user',
        text: 'Ótimo! Vou dar uma olhada.',
        isTyping: true,
        timestamp: '10:36',
      },
      {
        id: 'c3-8',
        sender: 'support',
        text: 'Fique à vontade, Mariana! Se tiver alguma dificuldade ou precisar de ajuda para utilizar a plataforma, pode me chamar, viu?',
        isTyping: true,
        timestamp: '10:37',
      },
    ],
  },
  {
    cliente: 'Ricardo Almeida',
    mensagens: [
      {
        id: 'c4-1',
        sender: 'user',
        text: 'Boa tarde! Estou pensando em abrir uma empresa, mas não entendo muito dessas questões de impostos e documentação.',
        isTyping: true,
        timestamp: '15:20',
      },
      {
        id: 'c4-2',
        sender: 'support',
        text: 'Boa tarde, Ricardo! Que notícia boa! Parabéns pela iniciativa de empreender.',
        isTyping: true,
        timestamp: '15:21',
      },
      {
        id: 'c4-3',
        sender: 'support',
        text: 'Um contador poderá ajudar você a entender qual tipo de empresa é mais adequado para sua atividade, além de orientar sobre documentação, impostos e custos.',
        isTyping: true,
        timestamp: '15:21',
      },
      {
        id: 'c4-4',
        sender: 'user',
        text: 'Moro no interior de São Paulo. Tem algum problema?',
        isTyping: true,
        timestamp: '15:22',
      },
      {
        id: 'c4-5',
        sender: 'support',
        text: 'Nenhum problema, Ricardo! A Vincis conecta você a profissionais que oferecem atendimento online em todo o Brasil.',
        isTyping: true,
        timestamp: '15:23',
      },
      {
        id: 'c4-6',
        sender: 'support',
        text: 'Temos uma página sobre abertura de empresas que acredito que será bastante útil para você: https://vincis.com.br/servico-abertura.',
        isTyping: true,
        timestamp: '15:23',
      },
      {
        id: 'c4-7',
        sender: 'user',
        text: 'E posso conversar com mais de um contador antes de decidir?',
        isTyping: true,
        timestamp: '15:24',
      },
      {
        id: 'c4-8',
        sender: 'support',
        text: 'Com certeza! Você pode enviar sua dúvida aos contadores da plataforma, conversar com diferentes profissionais e escolher aquele com quem se sentir mais confortável.',
        isTyping: true,
        timestamp: '15:25',
      },
      {
        id: 'c4-9',
        sender: 'user',
        text: 'Muito bom! Obrigado.',
        isTyping: true,
        timestamp: '15:26',
      },
      {
        id: 'c4-10',
        sender: 'support',
        text: 'Por nada, Ricardo! Desejo muito sucesso nessa nova etapa. Conte conosco sempre que precisar!',
        isTyping: true,
        timestamp: '15:27',
      },
    ],
  },
  {
    cliente: 'Fernanda Lima',
    mensagens: [
      {
        id: 'c5-1',
        sender: 'user',
        text: 'Olá, boa tarde! Abri meu MEI recentemente e um cliente está me pedindo uma nota fiscal, mas não sei como emitir. Vocês podem me ajudar?',
        isTyping: true,
        timestamp: '16:05',
      },
      {
        id: 'c5-2',
        sender: 'support',
        text: 'Boa tarde, Fernanda! Tudo bem? Claro que podemos ajudar! Você precisa emitir uma nota fiscal de venda de produtos ou de prestação de serviços?',
        isTyping: true,
        timestamp: '16:06',
      },
      {
        id: 'c5-3',
        sender: 'user',
        text: 'De venda de produtos. Nunca emiti uma nota fiscal e nem sei por onde começar.',
        isTyping: true,
        timestamp: '16:07',
      },
      {
        id: 'c5-4',
        sender: 'support',
        text: 'Entendi, Fernanda! Os procedimentos para emissão de notas fiscais de produtos podem variar de acordo com o estado onde sua empresa está registrada.',
        isTyping: true,
        timestamp: '16:08',
      },
      {
        id: 'c5-5',
        sender: 'support',
        text: 'Para essa situação, sugiro que você procure um assistente contábil com experiência em emissão de notas fiscais. Ele poderá orientar você sobre os primeiros passos, os cadastros necessários e como realizar a emissão.',
        isTyping: true,
        timestamp: '16:08',
      },
      {
        id: 'c5-6',
        sender: 'user',
        text: 'Ele pode me ensinar a emitir para que eu consiga fazer sozinha depois?',
        isTyping: true,
        timestamp: '16:09',
      },
      {
        id: 'c5-7',
        sender: 'support',
        text: 'Sim! Você pode contratar um atendimento específico para aprender a emitir suas notas fiscais e esclarecer suas dúvidas durante o processo.',
        isTyping: true,
        timestamp: '16:10',
      },
      {
        id: 'c5-8',
        sender: 'user',
        text: 'Preciso pagar alguma mensalidade para ter esse atendimento?',
        isTyping: true,
        timestamp: '16:11',
      },
      {
        id: 'c5-9',
        sender: 'support',
        text: 'Não precisa, Fernanda! Você pode contratar somente esse serviço, sem compromisso mensal. Essa é uma das vantagens da Vincis.',
        isTyping: true,
        timestamp: '16:12',
      },
      {
        id: 'c5-10',
        sender: 'user',
        text: 'Que bom! Como encontro esse profissional?',
        isTyping: true,
        timestamp: '16:13',
      },
      {
        id: 'c5-11',
        sender: 'support',
        text: 'Você pode acessar o menu Profissionais, selecionar a categoria Assistente Contábil e enviar sua dúvida aos profissionais dessa categoria. Se preferir, pode analisar os perfis e conversar diretamente com um especialista em emissão de notas fiscais.',
        isTyping: true,
        timestamp: '16:14',
      },
      {
        id: 'c5-12',
        sender: 'support',
        text: 'Vou deixar o endereço para facilitar: https://vincis.com.br/profissionais',
        isTyping: true,
        timestamp: '16:14',
      },
      {
        id: 'c5-13',
        sender: 'user',
        text: 'Muito obrigada pela atenção! Vou procurar um profissional agora.',
        isTyping: true,
        timestamp: '16:15',
      },
      {
        id: 'c5-14',
        sender: 'support',
        text: 'Por nada, Fernanda! Fico feliz em poder ajudar. Desejo muito sucesso com sua empresa e, sempre que precisar, pode me chamar, viu? 😊',
        isTyping: true,
        timestamp: '16:16',
      },
    ],
  },
];

const TypingText = ({ text, onComplete, speed = 40, isPaused = false }: { text: string; onComplete: () => void; speed?: number; isPaused?: boolean }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  // Garante um único aviso de conclusão, mesmo se o componente renderizar de novo.
  const completedRef = useRef(false);

  useEffect(() => {
    // Pausado: nenhum temporizador fica ativo; ao retomar, segue do mesmo caractere.
    if (isPaused) return;
    if (currentIndex < text.length) {
      const timer = setTimeout(() => {
        setCurrentIndex(prev => prev + 1);
      }, speed);
      return () => clearTimeout(timer);
    } else if (!completedRef.current) {
      completedRef.current = true;
      onComplete();
    }
  }, [currentIndex, text, speed, onComplete, isPaused]);

  return (
    // Sem classes próprias: herda do balão a mesma tipografia e cor da mensagem
    // concluída, nos dois temas. Só as letras progressivas e o cursor mudam.
    <span>
      {text.slice(0, currentIndex)}
      {currentIndex < text.length && (
        <span className="animate-pulse" style={{ animationPlayState: isPaused ? 'paused' : 'running' }}>|</span>
      )}
    </span>
  );
};

// 3D Notebook Component com tela maior
const Notebook3D = ({ children }: { children: React.ReactNode }) => {
  // Monitor estático: a inclinação que seguia o mouse foi removida.
  return (
    <div 
      className="relative w-full max-w-4xl mx-auto perspective-1500"
      style={{ perspective: '1500px' }}
    >
      <motion.div
        className="relative"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Notebook Base - Tamanho aumentado */}
        <div className="relative bg-gradient-to-b from-slate-800 to-slate-900 rounded-3xl p-3 shadow-2xl">
          {/* Screen Bezel */}
          <div className="bg-slate-950 rounded-2xl p-4 overflow-hidden">
            {/* Screen Content - Altura aumentada para 650px */}
            <div className="bg-background rounded-xl overflow-hidden h-[580px] flex flex-col">
              {children}
            </div>
          </div>
          
          {/* Webcam */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-slate-700 border border-slate-600">
            <div className="absolute inset-0.5 rounded-full bg-green-500/50 animate-pulse" />
          </div>
          
          {/* Logo */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
            <span className="text-slate-600 text-xs font-medium tracking-wider">VINCIS</span>
          </div>
        </div>

        {/* Keyboard Deck */}
        <div 
          className="absolute -bottom-10 left-0 right-0 h-10 bg-gradient-to-b from-slate-800 to-slate-900 rounded-b-3xl"
          style={{ 
            transform: 'rotateX(60deg) translateZ(-20px)',
            transformOrigin: 'top center'
          }}
        >
          {/* Trackpad */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-32 h-5 bg-slate-700/50 rounded-lg" />
        </div>

        {/* Glow Effect */}
        <div className="absolute -inset-4 bg-primary/20 rounded-[2rem] blur-3xl -z-10 opacity-50" />
      </motion.div>
    </div>
  );
};

// Chat Interface
const ChatInterface = ({ 
  messages, 
  userName,
  currentMessageIndex, 
  isTypingActive,
  isWaitingToType,
  onTypingComplete,
  isPaused,
  onTogglePause,
  onRestart
}: { 
  messages: ChatMessage[]; 
  userName: string;
  currentMessageIndex: number;
  isTypingActive: boolean;
  isWaitingToType: boolean;
  onTypingComplete: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
  onRestart: () => void;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [companyName] = useState('Vincis');

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [currentMessageIndex, isTypingActive, isWaitingToType]);

  const currentMessage = messages[currentMessageIndex];
  // A mensagem corrente só entra no chat quando as letras começam a aparecer;
  // antes disso, apenas o indicador "está digitando" do remetente é exibido.
  const visibleMessages = messages.slice(0, currentMessageIndex + (isTypingActive ? 1 : 0));
  const showTypingIndicator = Boolean(currentMessage?.isTyping) && isWaitingToType;
  const indicatorAnimation = { animationPlayState: isPaused ? 'paused' : 'running' } as const;

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-muted/50">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-12 h-12 rounded-full bg-gradient-gold flex items-center justify-center">
              <Bot className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-background" />
          </div>
          <div>
            <h4 className="font-semibold text-lg text-foreground">{companyName}</h4>
            <p className="text-sm text-green-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
              Online
            </p>
          </div>
        </div>
        
        {/* Control Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={onTogglePause}
            // 44px de alvo de toque; o `p-2` dava 32px.
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted transition-colors hover:bg-muted/80"
            title={isPaused ? "Continuar" : "Pausar"}
            aria-label={isPaused ? "Continuar demonstração" : "Pausar demonstração"}
          >
            {isPaused ? (
              <Play className="w-4 h-4 text-foreground" />
            ) : (
              <Pause className="w-4 h-4 text-foreground" />
            )}
          </button>
          <button
            onClick={onRestart}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/20 transition-colors hover:bg-primary/30"
            title="Reproduzir novamente"
            aria-label="Reproduzir demonstração novamente"
          >
            <MessageCircle className="w-4 h-4 text-primary" />
          </button>
        </div>
      </div>

      {/* Chat Messages - Scrollable Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-5 space-y-5"
        style={{ scrollBehavior: 'smooth' }}
      >
        {visibleMessages.map((msg, index) => {
          const isMessageTyping = isTypingActive && msg.isTyping;
          // Velocidade de digitação: cliente mais lento (75ms), empresa mais rápido (65ms)
          const typingSpeed = msg.sender === 'user' ? 75 : 65;
          
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-4 max-w-[80%] ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                {/* Avatar */}
                <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center ${
                  msg.sender === 'user' 
                    ? 'bg-primary/20' 
                    : 'bg-gradient-gold'
                }`}>
                  {msg.sender === 'user' ? (
                    <User className="w-5 h-5 text-primary" />
                  ) : (
                    <Bot className="w-5 h-5 text-primary-foreground" />
                  )}
                </div>

{/* Message Bubble */}
<div className={`relative px-4 py-3 rounded-2xl ${
  msg.sender === 'user'
    ? 'bg-primary text-primary-foreground dark:bg-[#1E3A8A] dark:text-white rounded-br-md'
    : 'bg-muted text-foreground rounded-bl-md'
}`}>
                  {/* Sender Name */}
                  <p className="text-xs font-semibold mb-1.5 opacity-70">
                    {msg.sender === 'user' ? userName : companyName}
                  </p>
                  {/* URLs longas das conversas quebram dentro do balão no mobile. */}
                  <p className="text-base leading-relaxed [overflow-wrap:anywhere]">
                    {index === currentMessageIndex && isMessageTyping ? (
                      <TypingText 
                        text={msg.text} 
                        onComplete={onTypingComplete}
                        speed={typingSpeed}
                        isPaused={isPaused}
                      />
                    ) : (
                      msg.text
                    )}
                  </p>
                  <div className={`flex items-center gap-1 mt-1 text-[10px] ${
                    msg.sender === 'user' ? 'text-primary-foreground/70 dark:text-white/70' : 'text-muted-foreground'
                  }`}>
                    <span>{msg.timestamp}</span>
                    {msg.sender === 'support' && index < currentMessageIndex && (
                      <CheckCheck className="w-3 h-3" />
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Typing Indicator */}
        {showTypingIndicator && currentMessage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`flex ${currentMessage.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className="flex gap-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                currentMessage.sender === 'user' ? 'bg-primary/20' : 'bg-gradient-gold'
              }`}>
                {currentMessage.sender === 'user' ? (
                  <User className="w-5 h-5 text-primary" />
                ) : (
                  <Bot className="w-5 h-5 text-primary-foreground" />
                )}
              </div>
              <div className="bg-muted px-5 py-3 rounded-2xl rounded-bl-md flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {currentMessage.sender === 'user' ? userName : companyName} está digitando
                </span>
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms', ...indicatorAnimation }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms', ...indicatorAnimation }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms', ...indicatorAnimation }} />
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Chat Input */}
      <div className="p-4 border-t border-border bg-muted/30">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Digite sua mensagem..."
              className="w-full px-4 py-2.5 pr-10 rounded-lg bg-muted border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              readOnly
              tabIndex={-1}
              aria-hidden="true"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-primary"
            >
              <Send className="w-3.5 h-3.5 text-primary-foreground" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function ChatDemo() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });
  const [conversationIndex, setConversationIndex] = useState(0);
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isTypingActive, setIsTypingActive] = useState(false);
  // Incrementado no "Reproduzir novamente" para descartar tempo restante de etapas antigas.
  const [rodada, setRodada] = useState(0);
  // Tempo que faltava no temporizador da etapa interrompida pela pausa.
  const restanteRef = useRef<{ etapa: string; ms: number } | null>(null);

  // Start animation when in view
  useEffect(() => {
    if (isInView && !hasStarted) {
      // A animação original começa somente quando o notebook entra na viewport.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasStarted(true);
    }
  }, [isInView, hasStarted]);

  // Auto-advance conversation
  useEffect(() => {
    // Pausado: nenhum temporizador fica ativo, inclusive o da troca de conversa.
    if (!hasStarted || isPaused) return;
    // Se está em modo de digitação, não avança até completar
    if (isTypingActive) return;

    const currentMessage = chatConversations[conversationIndex].mensagens[currentMessageIndex];
    const etapa = `${rodada}-${conversationIndex}-${currentMessageIndex}`;

    // Fim do atendimento: após uma pausa de leitura, o monitor passa ao próximo cliente.
    // Delay natural antes de começar a digitar (simulando tempo de resposta)
    const duracaoTotal = !currentMessage ? 4000 : currentMessage.sender === 'user' ? 1500 : 800;
    const avancar = !currentMessage
      ? () => {
          setConversationIndex(prev => (prev + 1) % chatConversations.length);
          setCurrentMessageIndex(0);
        }
      : () => setIsTypingActive(true);

    // Retomada após pausa: usa somente o tempo que faltava nesta mesma etapa.
    const duracao = restanteRef.current?.etapa === etapa ? restanteRef.current.ms : duracaoTotal;
    restanteRef.current = null;
    const inicio = Date.now();
    let disparou = false;
    const timeout = setTimeout(() => {
      disparou = true;
      avancar();
    }, duracao);
    return () => {
      clearTimeout(timeout);
      if (!disparou) {
        restanteRef.current = { etapa, ms: Math.max(0, duracao - (Date.now() - inicio)) };
      }
    };
  }, [conversationIndex, currentMessageIndex, hasStarted, isPaused, isTypingActive, rodada]);

  const handleTypingComplete = () => {
    setIsTypingActive(false);
    setCurrentMessageIndex(prev => prev + 1);
  };

  const restartConversation = () => {
    setConversationIndex(0);
    setCurrentMessageIndex(0);
    setIsPaused(false);
    setIsTypingActive(false);
    setRodada(prev => prev + 1);
  };

  const togglePause = () => {
    setIsPaused(!isPaused);
  };

  return (
    <section 
      ref={sectionRef}
      className="relative py-24 overflow-hidden"
    >
      {/* Background */}
      <div className="absolute inset-0 bg-background" />
      <div className="absolute inset-0 bg-grid opacity-30" />
      
      {/* Decorative Elements */}
      <div className="absolute top-1/4 -left-32 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 -right-32 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-16">
          <div className="h-8 mb-6"></div>
         
{/* H1 da Home (título principal da página). Era h2: o reset do Tailwind
              iguala h1 e h2, e as classes abaixo definem toda a aparência. */}
          <motion.h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6"
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Orientação <span className="text-primary">contábil</span> e <span className="text-primary">jurídica</span> online
          </motion.h1>

          <motion.p
            className="text-xl text-muted-foreground max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Única plataforma que conecta você a <span className="text-primary font-medium">contadores</span>
             , <span className="text-primary font-medium">advogados </span>e 
              <span className="text-primary font-medium"> profissionais da área</span>
          </motion.p>
        </div>

        {/* 3D Notebook with Chat */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.6 }}
        >
          <Notebook3D>
            <ChatInterface 
              messages={chatConversations[conversationIndex].mensagens}
              userName={chatConversations[conversationIndex].cliente}
              currentMessageIndex={currentMessageIndex}
              isTypingActive={isTypingActive}
              isWaitingToType={hasStarted && !isTypingActive}
              onTypingComplete={handleTypingComplete}
              isPaused={isPaused}
              onTogglePause={togglePause}
              onRestart={restartConversation}
            />
          </Notebook3D>
        </motion.div>

      </div>
    </section>
  );
}
