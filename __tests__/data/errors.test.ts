import { ApiError, describeError, shouldRetry } from '@/data/errors';

describe('describeError', () => {
  it('explains each failure kind in plain language', () => {
    expect(describeError(new ApiError('network', 'x')).title).toBe('Cannot reach the server');
    expect(describeError(new ApiError('timeout', 'x')).title).toBe('The server took too long');
    expect(describeError(new ApiError('decode', 'x')).title).toBe('Unexpected response');
    expect(describeError(new ApiError('invalid-request', 'bad id')).message).toBe('bad id');
  });

  it('shows the server problem title and detail for an http error', () => {
    const error = new ApiError('http', 'HTTP 404', {
      status: 404,
      problem: {
        type: 't',
        title: 'Device not found',
        status: 404,
        detail: 'No device with id dev-999.',
      },
    });
    expect(describeError(error)).toEqual({
      title: 'Device not found',
      message: 'No device with id dev-999.',
    });
  });

  it('falls back to the status when the server sent no problem body', () => {
    expect(describeError(new ApiError('http', 'HTTP 503', { status: 503 })).title).toBe(
      'Server error (503)',
    );
  });

  it('copes with something that is not an ApiError', () => {
    expect(describeError(new Error('boom')).title).toBe('Something went wrong');
    expect(describeError('boom').title).toBe('Something went wrong');
  });
});

describe('shouldRetry', () => {
  const http = (status: number) => new ApiError('http', `HTTP ${status}`, { status });

  it('retries transient failures up to twice', () => {
    expect(shouldRetry(0, new ApiError('network', 'x'))).toBe(true);
    expect(shouldRetry(1, new ApiError('timeout', 'x'))).toBe(true);
    expect(shouldRetry(2, new ApiError('network', 'x'))).toBe(false);
    expect(shouldRetry(0, http(503))).toBe(true);
  });

  it('does not retry what a retry cannot fix', () => {
    expect(shouldRetry(0, http(404))).toBe(false);
    expect(shouldRetry(0, http(400))).toBe(false);
    expect(shouldRetry(0, new ApiError('decode', 'x'))).toBe(false);
    expect(shouldRetry(0, new ApiError('invalid-request', 'x'))).toBe(false);
    expect(shouldRetry(0, new Error('boom'))).toBe(false);
  });
});
