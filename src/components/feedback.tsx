'use client'
import { useSearchParams } from 'next/navigation'
export function Feedback() {
  const params = useSearchParams()
  const issue = params.get('issue')
  if (params.get('reported') === '1')
    return (
      <p className="wrap panel mt-4" role="status">
        Report submitted for review.
      </p>
    )
  if (!issue) return null
  return (
    <p role="alert" className="wrap panel mt-4">
      {issue === 'invalid'
        ? 'Check the required fields, links and option limits.'
        : issue === 'duplicate'
          ? 'That username, slug or entry already exists.'
          : issue === 'limit'
            ? 'Duplicate content or too many posts. Please wait before trying again.'
            : 'Unable to save. Check your membership, permissions and editing window.'}
    </p>
  )
}
