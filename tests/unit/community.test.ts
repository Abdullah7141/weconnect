import { expect, test } from 'vitest'
import { post, slug, hub } from '../../src/lib/community'
test('slug and reserved hub paths', () => {
  expect(slug(' Café & UI/UX!')).toBe('cafe-ui-ux')
  expect(hub.shape.slug.safeParse('new').success).toBe(false)
})
test('poll limits and unsafe URLs', () => {
  const v = {
    title: 'Choose',
    body: 'Vote',
    link: '',
    type: 'poll',
    tags: '',
    options: 'a\nb',
    deadline: '',
  }
  expect(post.safeParse(v).success).toBe(true)
  for (const change of [
    { options: 'x\nx' },
    { link: 'javascript:alert(1)' },
    { tags: '1,2,3,4,5,6' },
    { options: '1\n2\n3\n4\n5\n6\n7' },
  ])
    expect(post.safeParse({ ...v, ...change }).success).toBe(false)
})
