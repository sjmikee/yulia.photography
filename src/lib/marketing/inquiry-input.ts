import { sources, channels, createInquiry, updateInquiry } from './attribution.ts';
import { dayIn, validDay } from './dates.ts';
export function recordId(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647) throw Error('id');
  return Number(value);
}
export function inquiryStatement(form: FormData, today = dayIn('Asia/Jerusalem')) {
  const date = String(form.get('received_on')),
    source = String(form.get('source')),
    channel = String(form.get('channel'));
  if (
    !validDay(date) ||
    date > today ||
    !Object.hasOwn(sources, source) ||
    source === 'unmatched' ||
    !Object.hasOwn(channels, channel)
  )
    throw Error('fields');
  const session = form.get('session_id');
  const args = [date, source, channel, session === '' ? null : recordId(session)];
  if (form.get('action') === 'edit')
    return { query: updateInquiry, args: [...args, recordId(form.get('id')), recordId(form.get('revision'))] };
  const key = String(form.get('submission_key'));
  if (
    form.get('action') !== 'create' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)
  )
    throw Error('submission');
  return { query: createInquiry, args: [...args, key] };
}
