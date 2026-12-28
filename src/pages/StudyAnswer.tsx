import { useSite } from '../core/Site'
import { originalLink, type Question } from '../core/model'

/** Keep the answer and its page reference together in review and favorites. */
export function StudyAnswer({question}: {question: Question}) {
  const {catalog, user, campusFileHref} = useSite()
  const material = catalog.materials.find(item => item.id === question.materialId)
  const rawLink = material && originalLink(material.url, question.page)
  const isOnlineHttp = typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:')
  const needLogin = Boolean(rawLink && isOnlineHttp && !user && rawLink.startsWith('./files/campus/'))
  const link = rawLink ? (needLogin ? '#/login?needAuth=1' : campusFileHref(rawLink)) : undefined
  return (
    <div className="study-answer-box">
      {question.answer && (
        <div className="study-answer-row">
          <span className="study-answer-k">参考答案</span>
          <span>{question.answer}</span>
        </div>
      )}
      {question.explanation && (
        <div className="study-answer-row">
          <span className="study-answer-k">{question.source === '真题' ? '习课会整理解析' : '解析说明'}</span>
          <span>{question.explanation}</span>
        </div>
      )}
      {link && material && (
        <div className="study-answer-row">
          <span className="study-answer-k">出处</span>
          <a className="text-link" href={link} target="_blank" rel="noopener noreferrer">
            {material.title} 第 {question.page} 页
          </a>
        </div>
      )}
    </div>
  )
}
