import { useEffect, useMemo, useState } from 'react'
import type { DayNightQuestion, ScienceAgeMode } from '../../../data/science'
import { getDayNightQuizQueue } from '../../../data/scienceNarration'
import NarrationButton from '../narration/NarrationButton'

interface QuestionState {
  selected: number | null
  wrongAttempts: number
  solved: boolean
}

interface DayNightQuizProps {
  questions: DayNightQuestion[]
  mode: ScienceAgeMode
  onJumpEvidence: (hour: number) => void
  onProgressChange: (allSolved: boolean, solvedCount: number, totalCount: number) => void
}

export default function DayNightQuiz({ questions, mode, onJumpEvidence, onProgressChange }: DayNightQuizProps) {
  const [states, setStates] = useState<Record<string, QuestionState>>({})
  const quizQueue = useMemo(() => getDayNightQuizQueue(questions, mode), [questions, mode])

  const solvedCount = questions.filter((q) => states[q.id]?.solved).length
  const allSolved = questions.length > 0 && solvedCount === questions.length

  useEffect(() => {
    onProgressChange(allSolved, solvedCount, questions.length)
  }, [allSolved, solvedCount, questions.length, onProgressChange])

  const handleSelect = (q: DayNightQuestion, idx: number) => {
    setStates((prev) => {
      const cur = prev[q.id] ?? { selected: null, wrongAttempts: 0, solved: false }
      if (cur.solved) return prev
      const correct = idx === q.answerIndex
      return {
        ...prev,
        [q.id]: {
          selected: idx,
          wrongAttempts: correct ? cur.wrongAttempts : cur.wrongAttempts + 1,
          solved: correct,
        },
      }
    })
  }

  return (
    <div className="sci-quiz-list">
      {questions.map((q, qIndex) => {
        const st = states[q.id] ?? { selected: null, wrongAttempts: 0, solved: false }
        const hint = st.wrongAttempts > 0 ? q.hints[Math.min(st.wrongAttempts - 1, q.hints.length - 1)] : null
        return (
          <article key={q.id} className={`sci-panel-card sci-quiz-card ${st.solved ? 'is-solved' : ''}`}>
            <div className="sci-quiz-head">
              <div className="sci-quiz-tag-group">
                <span className="sci-tag">第 {qIndex + 1} 题</span>
                {quizQueue[qIndex] && (
                  <NarrationButton clip={quizQueue[qIndex]} queue={quizQueue} label={`第 ${qIndex + 1} 题题目`} idleText="听题" />
                )}
              </div>
              {st.solved ? (
                <span className="sci-status-ok">已通过 · 可以讲道理啦</span>
              ) : (
                <span className="sci-mini-note">答错不扣分，可以无限试</span>
              )}
            </div>
            <h4 className="sci-quiz-prompt">{q.prompt[mode]}</h4>
            <div className="sci-quiz-options">
              {q.options.map((opt, idx) => {
                const isSelected = st.selected === idx
                const cls = st.solved
                  ? idx === q.answerIndex
                    ? 'is-correct'
                    : ''
                  : isSelected
                    ? 'is-selected'
                    : ''
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`sci-quiz-option ${cls}`}
                    onClick={() => handleSelect(q, idx)}
                    disabled={st.solved}
                    aria-pressed={isSelected}
                  >
                    <span className="sci-option-letter">{String.fromCharCode(65 + idx)}</span>
                    <span>{opt}</span>
                  </button>
                )
              })}
            </div>
            {!st.solved && hint && (
              <div className="sci-hint-box" role="status">
                <p>
                  <strong>线索提示：</strong>
                  {hint}
                </p>
                <button type="button" className="sci-outline-btn sci-sm-btn" onClick={() => onJumpEvidence(q.evidenceHour)}>
                  {q.evidenceLabel}
                </button>
              </div>
            )}
            {st.solved && (
              <div className="sci-explain-box">
                <strong>科学解释：</strong>
                {q.explain}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
