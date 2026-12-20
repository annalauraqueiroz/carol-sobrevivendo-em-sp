import { useEffect, useState, useCallback, useRef } from 'react';
import { MinigameResult } from '../../types/game';
import { CarolPortrait } from '../CarolPortrait';
import { audio } from '../../engine/audio';

interface OfficeChaosProps {
  day: number;
  hasNoiseCancel: boolean;
  onComplete: (result: MinigameResult) => void;
}

interface OfficeTask {
  emoji: string;
  prompt: string;
  options: { label: string; correct: boolean }[];
}

const TASK_POOL: OfficeTask[] = [
  {
    emoji: '📊',
    prompt: 'A planilha do budget da Faria Lima deu erro #REF! antes da reunião!',
    options: [
      { label: 'Arrumar o PROCV', correct: true },
      { label: 'Fechar sem salvar', correct: false },
    ],
  },
  {
    emoji: '📅',
    prompt: 'Convite: "Alinhamento de 1h30" que claramente podia ser um e-mail.',
    options: [
      { label: 'Recusar e mandar resumo', correct: true },
      { label: 'Aceitar e sofrer', correct: false },
    ],
  },
  {
    emoji: '🎙️',
    prompt: 'ALERTA! Seu microfone está aberto no Teams durante a call!',
    options: [
      { label: 'MUTAR AGORA!', correct: true },
      { label: 'Reclamar do chefe', correct: false },
    ],
  },
  {
    emoji: '🦺',
    prompt: 'Colega de colete puffer parou na sua mesa pra falar de cripto e beach tennis!',
    options: [
      { label: 'Fingir call urgente', correct: true },
      { label: 'Perguntar qual moeda', correct: false },
    ],
  },
  {
    emoji: '💬',
    prompt: 'Slack do Diretor: "Carol, consegue me mandar o deck atualizado?"',
    options: [
      { label: 'Enviar PDF revisado', correct: true },
      { label: 'Visualizar e sumir', correct: false },
    ],
  },
  {
    emoji: '📧',
    prompt: 'Alguém deu "Responder a Todos" para os 800 funcionários da empresa!',
    options: [
      { label: 'Silenciar thread', correct: true },
      { label: 'Responder "Me tirem"', correct: false },
    ],
  },
  {
    emoji: '💻',
    prompt: 'Windows quer reiniciar para atualizar 3 minutos antes da entrega!',
    options: [
      { label: 'Adiar e salvar tudo', correct: true },
      { label: 'Clicar Reiniciar', correct: false },
    ],
  },
  {
    emoji: '📈',
    prompt: 'Cliente pediu um "ajustezinho pequeno" (refazer tudo) pra hoje!',
    options: [
      { label: 'Negociar prazo', correct: true },
      { label: 'Aceitar virar noite', correct: false },
    ],
  },
  {
    emoji: '🖨️',
    prompt: 'A impressora do andar travou bem na sua vez!',
    options: [
      { label: 'Enviar digital', correct: true },
      { label: 'Chutar a máquina', correct: false },
    ],
  },
  {
    emoji: '🧾',
    prompt: 'O financeiro cobrou a nota fiscal do reembolso de táxi!',
    options: [
      { label: 'Subir no sistema', correct: true },
      { label: 'Deixar vencer', correct: false },
    ],
  },
  {
    emoji: '☕',
    prompt: 'A máquina de café da copa ficou sem cápsula às 9h da manhã!',
    options: [
      { label: 'Buscar na outra copa', correct: true },
      { label: 'Chorar em silêncio', correct: false },
    ],
  },
  {
    emoji: '🥶',
    prompt: 'Ar-condicionado do andar no 15°C e você só veio de camisa social!',
    options: [
      { label: 'Pegar casaco reserva', correct: true },
      { label: 'Virar picolé na mesa', correct: false },
    ],
  },
  {
    emoji: '🗣️',
    prompt: 'Falaram "vamos ter sinergia num brainstorm fora da caixa ASAP"!',
    options: [
      { label: 'Anotar e traduzir', correct: true },
      { label: 'Rir alto na call', correct: false },
    ],
  },
  {
    emoji: '🔋',
    prompt: 'Bateria do notebook em 3% bem na sua apresentação pro cliente!',
    options: [
      { label: 'Plugar o carregador!', correct: true },
      { label: 'Rezar pra aguentar', correct: false },
    ],
  },
  {
    emoji: '📲',
    prompt: 'Quase mandou o print reclamando do projeto no grupo com o chefe!',
    options: [
      { label: 'Apagar rapidíssimo!', correct: true },
      { label: 'Fingir que foi hack', correct: false },
    ],
  },
  {
    emoji: '📎',
    prompt: 'O Excel ficou "(Não Respondendo)" depois de 2 horas de trabalho!',
    options: [
      { label: 'Aguardar recuperação', correct: true },
      { label: 'Puxar da tomada', correct: false },
    ],
  },
  {
    emoji: '🎤',
    prompt: 'Seu colega está apresentando com o microfone no mudo há 3 minutos!',
    options: [
      { label: 'Avisar "tá no mudo!"', correct: true },
      { label: 'Só balançar a cabeça', correct: false },
    ],
  },
  {
    emoji: '🗓️',
    prompt: 'Marcaram uma reunião presencial na sexta-feira às 17h45!',
    options: [
      { label: 'Propor resumo rápido', correct: true },
      { label: 'Aceitar sem questionar', correct: false },
    ],
  },
  {
    emoji: '📱',
    prompt: 'Notificação do grupo da família aparecendo no compartilhamento de tela!',
    options: [
      { label: 'Ativar Não Perturbe', correct: true },
      { label: 'Deixar o chefe ler', correct: false },
    ],
  },
  {
    emoji: '🥤',
    prompt: 'O estagiário esbarrou no copo d’água bem do lado do seu notebook!',
    options: [
      { label: 'Salvar o notebook!', correct: true },
      { label: 'Assistir em câmera lenta', correct: false },
    ],
  },
  {
    emoji: '🎧',
    prompt: 'Começou furadeira no prédio vizinho bem na hora da sua call!',
    options: [
      { label: 'Ligar filtro de ruído', correct: true },
      { label: 'Gritar mais alto', correct: false },
    ],
  },
  {
    emoji: '🎂',
    prompt: 'Avisaram que tem bolo de aniversário na copa do 8º andar!',
    options: [
      { label: 'Ir depois da entrega', correct: true },
      { label: 'Sair no meio da call', correct: false },
    ],
  },
  {
    emoji: '🕶️',
    prompt: 'O diretor perguntou do nada: "Carol, como fechou aquele KPI?"',
    options: [
      { label: 'Abrir o dashboard já', correct: true },
      { label: 'Fingir que travou o vídeo', correct: false },
    ],
  },
  {
    emoji: '🚪',
    prompt: 'Fila gigante de 40 pessoas pro elevador na saída da firma!',
    options: [
      { label: 'Descer pela escada', correct: true },
      { label: 'Dormir no saguão', correct: false },
    ],
  },
  {
    emoji: '⏰',
    prompt: 'O ponto eletrônico travou e não reconheceu seu crachá!',
    options: [
      { label: 'Registrar no app do RH', correct: true },
      { label: 'Ir embora sem bater', correct: false },
    ],
  },
  {
    emoji: '💼',
    prompt: 'Mandaram um deck em inglês cheio de sigla: "dá um double-check EOD"!',
    options: [
      { label: 'Revisar até o fim do dia', correct: true },
      { label: 'Responder só "blz"', correct: false },
    ],
  },
];

function buildShiftQueue(count: number): OfficeTask[] {
  const shuffled = [...TASK_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count).map((t) => {
    const opts = [...t.options];
    if (Math.random() < 0.5) opts.reverse();
    return { ...t, options: opts };
  });
}

export function OfficeChaos({ day, hasNoiseCancel, onComplete }: OfficeChaosProps) {
  const totalTasks = Math.min(11, 6 + Math.floor(day / 5));
  const taskTimeMs = Math.max(2100, 4200 - day * 68);

  const [started, setStarted] = useState(false);
  const [queue] = useState<OfficeTask[]>(() => buildShiftQueue(totalTasks));
  const [taskIdx, setTaskIdx] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(taskTimeMs);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; good: boolean } | null>(null);

  const finishedRef = useRef(false);
  const task = queue[taskIdx] || queue[0];

  const finishShift = useCallback(
    (finalCorrect: number, finalWrong: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const accuracy = finalCorrect / totalTasks;
      const passed = accuracy >= 0.5;
      const perfect = finalWrong === 0;

      if (passed) audio.playSuccess();
      else audio.playHit();

      const earnedMoney = Math.round(32 + finalCorrect * 9 + (perfect ? 25 : 0));
      const sanityLoss = Math.max(0, finalWrong * (hasNoiseCancel ? 5 : 7) + (perfect ? -4 : 3));

      onComplete({
        success: passed,
        score: finalCorrect * 45 + (perfect ? 100 : 0),
        energyDelta: -12,
        sanityDelta: -sanityLoss,
        moneyDelta: earnedMoney,
        rhDelta: accuracy < 0.4 ? -1 : 0,
        perfect,
        summary: perfect
          ? `EXPEDIENTE PERFEITO na Faria Lima! (${finalCorrect}/${totalTasks}) Ganhou +R$ ${earnedMoney} de bônus/VR!`
          : passed
            ? `Sobreviveu ao escritório (${finalCorrect}/${totalTasks} acertos)! Recebeu +R$ ${earnedMoney} de VR/diária.`
            : `Dia caótico no trabalho (${finalCorrect}/${totalTasks})! Levou bronca do RH (-1 Vida RH), mas ganhou +R$ ${earnedMoney}.`,
      });
    },
    [hasNoiseCancel, onComplete, totalTasks]
  );

  const handleAnswer = useCallback(
    (isCorrect: boolean, timedOut = false) => {
      if (finishedRef.current) return;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextWrong = wrongCount + (isCorrect ? 0 : 1);

      if (isCorrect) {
        audio.playCoin();
        setCombo((c) => c + 1);
        setFeedback({ text: 'MANDOU BEM!', good: true });
      } else {
        audio.playHit();
        setCombo(0);
        setFeedback({ text: timedOut ? 'TEMPO ESGOTADO!' : 'DEU RUIM NO TRAMPO!', good: false });
      }

      setCorrectCount(nextCorrect);
      setWrongCount(nextWrong);

      if (taskIdx + 1 >= totalTasks) {
        setTimeout(() => finishShift(nextCorrect, nextWrong), 280);
      } else {
        setTaskIdx((i) => i + 1);
        setTimeLeftMs(taskTimeMs);
      }
    },
    [correctCount, wrongCount, taskIdx, totalTasks, taskTimeMs, finishShift]
  );

  useEffect(() => {
    if (!started || finishedRef.current) return;
    const interval = setInterval(() => {
      setTimeLeftMs((prev) => {
        if (prev <= 60) {
          handleAnswer(false, true);
          return taskTimeMs;
        }
        return prev - 60;
      });
    }, 60);
    return () => clearInterval(interval);
  }, [started, taskIdx, handleAnswer, taskTimeMs]);

  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        handleAnswer(task.options[0].correct);
      } else if (e.key === '2' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        handleAnswer(task.options[1].correct);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, task, handleAnswer]);

  const pct = Math.max(0, Math.min(100, (timeLeftMs / taskTimeMs) * 100));

  if (!started) {
    return (
      <div className="pixel-box" style={{ textAlign: 'center', padding: 20 }}>
        <div className="pixel-title" style={{ fontSize: 13, color: '#4cc9f0', marginBottom: 12 }}>
          💼 EXPEDIENTE NA FARIA LIMA
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <CarolPortrait mood="neutral" size={84} />
        </div>
        <p style={{ fontSize: 21, maxWidth: 500, margin: '0 auto 14px' }}>
          Responda rápido às demandas do escritório ({totalTasks} situações sem repetir)! Quanto mais você acertar,
          maior seu <strong>bônus diário / VR</strong> para bancar cafés e gelatos!
        </p>
        <div style={{ fontSize: 17, color: '#b6b0d6', marginBottom: 16 }}>
          PC: clique ou use teclas 1 / 2 (ou ← / →) • Celular: toque na resposta certa
        </div>
        <button
          className="pixel-btn blue"
          onClick={() => {
            audio.playClick();
            setStarted(true);
          }}
        >
          ▶ BATER O PONTO!
        </button>
      </div>
    );
  }

  return (
    <div className="pixel-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
        <div className="pixel-title" style={{ fontSize: 11, color: '#4cc9f0' }}>
          💼 TAREFA {taskIdx + 1}/{totalTasks}
        </div>
        <div className="pixel-label" style={{ display: 'flex', gap: 10 }}>
          <span style={{ color: '#06d6a0' }}>✔ {correctCount}</span>
          <span style={{ color: '#ff6b9d' }}>✖ {wrongCount}</span>
          {combo >= 2 && <span style={{ color: '#ffd166' }}>🔥 COMBO x{combo}</span>}
        </div>
      </div>

      <div className="stat-meter" style={{ height: 14, marginBottom: 14 }}>
        <div
          className="stat-fill"
          style={{
            width: `${pct}%`,
            background: pct > 40 ? '#06d6a0' : pct > 20 ? '#ffd166' : '#e63946',
            transition: 'width 0.06s linear',
          }}
        />
      </div>

      <div className="carol-portrait-row">
        <CarolPortrait mood={feedback ? (feedback.good ? 'happy' : 'panic') : 'stressed'} size={72} />
        <div className="speech-bubble">
          <div style={{ fontSize: 28, marginBottom: 2 }}>{task.emoji}</div>
          <div>{task.prompt}</div>
          {feedback && (
            <div
              className="pixel-label"
              style={{ marginTop: 6, color: feedback.good ? '#06d6a0' : '#ff6b9d' }}
            >
              {feedback.text}
            </div>
          )}
        </div>
      </div>

      <div className="transport-grid">
        {task.options.map((opt, idx) => (
          <button
            key={opt.label}
            className={`pixel-btn ${idx === 0 ? 'blue' : 'primary'}`}
            style={{ minHeight: 62, fontSize: 10 }}
            onClick={() => handleAnswer(opt.correct)}
          >
            [{idx + 1}] {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
