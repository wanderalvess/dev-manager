import { describe, expect, it } from 'vitest';
import { createApiEvidenceRedactor } from './scenarioEvidenceRedaction';

describe('scenario evidence redaction', () => {
  it('redacts session credential aliases and short values without changing ordinary fields', () => {
    const request = {
      method: 'GET' as const,
      url: 'https://api.example.test/items?session_id=a&sid=xy&page=2',
      headers: { 'X-Session-Id': 'a', 'X-Request-Id': 'ordinary-id' },
      body: JSON.stringify({
        sessionId: 'a',
        session_id: 'xy',
        sid: 'z',
        session_count: 3,
        productName: 'Ordinary Widget'
      })
    };
    const response = {
      status: 200,
      durationMs: 1,
      headers: { 'x-session-token': 'xy', 'x-request-id': 'ordinary-id' },
      body: JSON.stringify({
        sessionId: 'a',
        session_token: 'xy',
        session_count: 3,
        productName: 'Ordinary Widget'
      }),
      isJson: true
    };
    const redactor = createApiEvidenceRedactor({ request, response });
    const safeRequest = redactor.sanitizeRequest(request);
    const safeResponse = redactor.sanitizeResponse(response);

    expect(safeRequest.url).toBe('https://api.example.test/items?session_id=***&sid=***&page=2');
    expect(safeRequest.headers).toEqual({ 'X-Session-Id': '***', 'X-Request-Id': 'ordinary-id' });
    expect(JSON.parse(safeRequest.body!)).toEqual({
      sessionId: '***',
      session_id: '***',
      sid: '***',
      session_count: 3,
      productName: 'Ordinary Widget'
    });
    expect(safeResponse?.headers).toEqual({ 'x-session-token': '***', 'x-request-id': 'ordinary-id' });
    expect(JSON.parse(safeResponse!.body)).toEqual({
      sessionId: '***',
      session_token: '***',
      session_count: 3,
      productName: 'Ordinary Widget'
    });
    expect(redactor.sanitizeText('sessionId=a; session_id=xy; sid=z; session_count=3; productName=Ordinary Widget')).toBe(
      'sessionId=***; session_id=***; sid=***; session_count=3; productName=Ordinary Widget'
    );
  });

  it('redacts short secrets echoed as standalone text while preserving unrelated words', () => {
    const redactor = createApiEvidenceRedactor({
      request: {
        method: 'GET',
        url: 'https://api.example.test/items',
        headers: { 'X-API-Key': 'a' },
        body: JSON.stringify({ sessionId: 'xy' })
      }
    });

    expect(redactor.sanitizeText('a')).toBe('***');
    expect(redactor.sanitizeText('xy')).toBe('***');
    expect(redactor.sanitizeText('The sessionId was xy and the API key: a')).toBe('The sessionId was *** and the API key: ***');
    expect(redactor.sanitizeText('A normal sentence mentions a person and an xy coordinate.')).toBe(
      'A normal sentence mentions a person and an xy coordinate.'
    );
  });

  it('redacts three-character secrets at token boundaries without changing larger identifiers', () => {
    const redactor = createApiEvidenceRedactor({
      request: {
        method: 'GET',
        url: 'https://api.example.test/items',
        headers: { 'X-API-Key': 'abc' }
      }
    });

    expect(redactor.sanitizeText('Response echoed abc; status=ok.')).toBe('Response echoed ***; status=ok.');
    expect(redactor.sanitizeText('identifier abcSuffix remains intact.')).toBe('identifier abcSuffix remains intact.');
  });
});
