import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { inquiryStatement } from '../src/lib/marketing/inquiry-input.ts';
import { attributionQuery } from '../src/lib/marketing/attribution.ts';

test('CRM attribution reconciles deposit-confirmed values, dated cash and explicit session links', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE clients(id int PRIMARY KEY);
      CREATE TABLE sessions(id int PRIMARY KEY, client_id int REFERENCES clients, session_price numeric(12,2), to_pay numeric(12,2));
      INSERT INTO clients VALUES (1);
      INSERT INTO sessions VALUES (1,1,250.30,0),(2,1,800.87,700.87),(3,1,700.01,0),(4,1,500.15,400.15);`);
    for (const file of [
      '20261003-client-workflow.sql',
      '20261206-marketing-inquiries.sql',
      '20261207-marketing-inquiry-submissions.sql',
    ])
      await db.exec(await readFile(new URL('../migrations/' + file, import.meta.url), 'utf8'));
    await db.exec(`UPDATE sessions SET workflow='{"status":"cancelled"}' WHERE id=2;
      INSERT INTO session_payments(session_id, stage, amount, paid_on) VALUES
      (1,'deposit',100,'2026-06-01'),(1,'balance',150.30,'2026-06-02'),
      (2,'deposit',100,'2026-06-01'),(4,'deposit',100,'2026-05-30'),(4,'balance',400.15,'2026-06-05');
      INSERT INTO marketing_inquiries(received_on,source,channel,session_id) VALUES
      ('2026-05-30','referral','whatsapp',1),('2026-06-01','unknown','instagram',2),('2026-06-01','instagram','phone',NULL);`);
    const result = await db.query(attributionQuery, ['2026-06-01', '2026-06-30']);
    const rows = Object.fromEntries(result.rows.map((r) => [r.source, r]));
    assert.deepEqual(rows.referral, {
      source: 'referral',
      inquiries: 0,
      unlinked: 0,
      converted: 0,
      bookings: 1,
      booked: '250.30',
      collected: '250.30',
      payments: 2,
    });
    assert.equal(rows.unknown.converted, 1);
    assert.equal(rows.unknown.booked, '800.87');
    assert.equal(rows.unknown.collected, '100.00');
    assert.equal(rows.instagram.unlinked, 1);
    assert.equal(rows.unmatched.collected, '400.15');
    assert.equal(rows.unmatched.bookings, 0);
    assert.equal(rows.unmatched.booked, '0');
    await assert.rejects(
      db.exec(
        "INSERT INTO marketing_inquiries(received_on,source,channel,session_id) VALUES(current_date,'google','phone',1)"
      ),
      { code: '23505' }
    );
    await assert.rejects(
      db.exec(
        "INSERT INTO marketing_inquiries(received_on,source,channel,session_id) VALUES(current_date,'google','phone',999)"
      ),
      { code: '23503' }
    );
    const form = new FormData();
    const key = crypto.randomUUID();
    for (const [k, v] of Object.entries({
      action: 'create',
      submission_key: key,
      received_on: '2026-06-02',
      source: 'returning',
      channel: 'phone',
      session_id: '3',
    }))
      form.set(k, v);
    const save = () => {
      const { query, args } = inquiryStatement(form, '2026-06-30');
      return db.query(query, args);
    };
    const created = await save();
    assert.deepEqual((await save()).rows, created.rows);
    form.set('channel', 'email');
    assert.equal((await save()).rows.length, 0);
    form.set('id', String(created.rows[0].id));
    form.set('action', 'edit');
    form.set('revision', '1');
    assert.equal((await save()).rows.length, 1);
    assert.equal((await save()).rows.length, 0);
    form.set('source', 'unmatched');
    assert.throws(save);
    form.set('source', 'google');
    form.set('session_id', '-1');
    assert.throws(save);
    form.set('session_id', '');
    form.set('received_on', '2026-07-01');
    assert.throws(save);
  } finally {
    await db.close();
  }
});
