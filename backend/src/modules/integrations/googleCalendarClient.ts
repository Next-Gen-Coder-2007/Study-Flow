import { loadEnv } from '../../config/env';

export interface GoogleOAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  email: string | null;
}

export interface GoogleCalendarRawEvent {
  id: string;
  summary: string;
  description?: string;
  startTime: string;
  endTime: string;
  isAllDay?: boolean;
  extendedProperties?: {
    private?: {
      studyflowManaged?: string;
      studyBlockId?: string;
    };
  };
}

export interface GoogleCalendarAdapter {
  exchangeAuthCode(code: string): Promise<GoogleOAuthTokens>;
  refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    expiresInSeconds: number;
  }>;
  listEvents(
    accessToken: string,
    syncToken: string | null,
  ): Promise<{
    events: GoogleCalendarRawEvent[];
    nextSyncToken: string | null;
  }>;
  createEvent(
    accessToken: string,
    event: {
      title: string;
      description: string;
      startTime: string;
      endTime: string;
      studyBlockId?: string | null;
    },
  ): Promise<{ externalEventId: string }>;
  updateEvent(
    accessToken: string,
    externalEventId: string,
    event: {
      title?: string;
      description?: string;
      startTime?: string;
      endTime?: string;
    },
  ): Promise<void>;
  deleteEvent(accessToken: string, externalEventId: string): Promise<void>;
}

export class GoogleAuthExpiredError extends Error {
  constructor(message = 'Google Calendar authorization expired or revoked') {
    super(message);
    this.name = 'GoogleAuthExpiredError';
  }
}

const defaultAdapter: GoogleCalendarAdapter = {
  async exchangeAuthCode(code: string): Promise<GoogleOAuthTokens> {
    const env = loadEnv();
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new Error(
        'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured in backend/.env',
      );
    }
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }).toString(),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new GoogleAuthExpiredError(
        `Failed to exchange Google OAuth code (${res.status}): ${errBody.slice(0, 150)}`,
      );
    }
    const json = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    let email: string | null = null;
    try {
      const calRes = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary',
        { headers: { Authorization: `Bearer ${json.access_token}` } },
      );
      if (calRes.ok) {
        const cal = (await calRes.json()) as { id?: string };
        if (cal.id && cal.id.includes('@')) {
          email = cal.id;
        }
      }
    } catch {
      // Optional metadata lookup
    }

    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? '',
      expiresInSeconds: json.expires_in ?? 3600,
      email,
    };
  },

  async refreshAccessToken(refreshToken: string) {
    const env = loadEnv();
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        grant_type: 'refresh_token',
      }).toString(),
    });
    if (res.status === 400 || res.status === 401) {
      throw new GoogleAuthExpiredError('Google refresh token expired or revoked');
    }
    if (!res.ok) {
      throw new Error('Failed to refresh Google access token');
    }
    const json = (await res.json()) as {
      access_token: string;
      expires_in: number;
    };
    return {
      accessToken: json.access_token,
      expiresInSeconds: json.expires_in ?? 3600,
    };
  },

  async listEvents(accessToken: string, syncToken: string | null) {
    const params = new URLSearchParams({ singleEvents: 'true', maxResults: '100' });
    if (syncToken) {
      params.set('syncToken', syncToken);
    } else {
      params.set(
        'timeMin',
        new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
      );
    }
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (res.status === 401) {
      throw new GoogleAuthExpiredError();
    }
    if (!res.ok) {
      throw new Error(`Google Calendar listEvents failed (${res.status})`);
    }
    const json = (await res.json()) as {
      items?: Array<{
        id: string;
        summary?: string;
        description?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
        extendedProperties?: {
          private?: { studyflowManaged?: string; studyBlockId?: string };
        };
      }>;
      nextSyncToken?: string;
    };

    const events: GoogleCalendarRawEvent[] = (json.items ?? []).map((e) => ({
      id: e.id,
      summary: e.summary ?? 'Untitled Event',
      description: e.description ?? '',
      startTime: e.start?.dateTime ?? `${e.start?.date}T00:00:00.000Z`,
      endTime: e.end?.dateTime ?? `${e.end?.date}T23:59:59.000Z`,
      isAllDay: Boolean(e.start?.date && !e.start?.dateTime),
      extendedProperties: e.extendedProperties,
    }));

    return {
      events,
      nextSyncToken: json.nextSyncToken ?? null,
    };
  },

  async createEvent(accessToken, event) {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: event.title,
          description: event.description,
          start: { dateTime: event.startTime },
          end: { dateTime: event.endTime },
          extendedProperties: {
            private: {
              studyflowManaged: 'true',
              ...(event.studyBlockId ? { studyBlockId: event.studyBlockId } : {}),
            },
          },
        }),
      },
    );
    if (res.status === 401) throw new GoogleAuthExpiredError();
    if (!res.ok) throw new Error(`Google createEvent failed (${res.status})`);
    const json = (await res.json()) as { id: string };
    return { externalEventId: json.id };
  },

  async updateEvent(accessToken, externalEventId, event) {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(externalEventId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(event.title !== undefined ? { summary: event.title } : {}),
          ...(event.description !== undefined
            ? { description: event.description }
            : {}),
          ...(event.startTime !== undefined
            ? { start: { dateTime: event.startTime } }
            : {}),
          ...(event.endTime !== undefined
            ? { end: { dateTime: event.endTime } }
            : {}),
        }),
      },
    );
    if (res.status === 401) throw new GoogleAuthExpiredError();
    if (!res.ok) throw new Error(`Google updateEvent failed (${res.status})`);
  },

  async deleteEvent(accessToken, externalEventId) {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(externalEventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (res.status === 401) throw new GoogleAuthExpiredError();
    if (!res.ok && res.status !== 404) {
      throw new Error(`Google deleteEvent failed (${res.status})`);
    }
  },
};

let activeAdapter: GoogleCalendarAdapter = defaultAdapter;

export function setGoogleCalendarAdapter(adapter: GoogleCalendarAdapter): void {
  activeAdapter = adapter;
}

export function resetGoogleCalendarAdapter(): void {
  activeAdapter = defaultAdapter;
}

export function getGoogleCalendarAdapter(): GoogleCalendarAdapter {
  return activeAdapter;
}
