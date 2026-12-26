import { linkProblem } from './link'

it.each(['https://drive.google.com/file/1?x=1#a', 'http://example.com', 'HTTPS://Example.com/a'])('accepts %s', url => expect(linkProblem(url)).toBeUndefined())
it.each(['', 'javascript:alert(1)', ' javascript:alert(1)', 'data:text/html,x', 'drive.google.com/x', '/files/1', '//evil.com', 'https://', 'https://a b.com', 'file:///c:/x'])(
  'refuses %j', url => expect(linkProblem(url)).toBe('Enter a link that starts with https:// or http://'))
