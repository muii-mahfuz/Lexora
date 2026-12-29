import { Injectable } from '@nestjs/common';

export interface InvitationMessage {
  to: string;
  /** The firm leads its own invitation; Lexora only signs it. */
  organizationName: string;
  url: string;
  createdAt: string;
}

export interface InvitationDelivery {
  deliver(to: string, organizationName: string, token: string): Promise<void>;
  listFor(email: string): InvitationMessage[];
}

@Injectable()
export class LocalInvitationDelivery implements InvitationDelivery {
  private readonly messages: InvitationMessage[] = [];

  async deliver(to: string, organizationName: string, token: string): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Local invitation delivery is disabled in production.');
    }
    const origin = process.env.LEXORA_WEB_ORIGIN ?? 'https://localhost:3000';
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' || parsed.origin !== origin) {
      throw new Error('LEXORA_WEB_ORIGIN must be a canonical HTTPS origin.');
    }
    this.messages.unshift({
      to,
      organizationName,
      url: `${origin}/invitations/accept?token=${encodeURIComponent(token)}`,
      createdAt: new Date().toISOString(),
    });
    if (this.messages.length > 100) this.messages.length = 100;
  }

  listFor(email: string): InvitationMessage[] {
    if (process.env.NODE_ENV === 'production') return [];
    const normalized = email.trim().toLowerCase();
    return this.messages.filter((message) => message.to === normalized);
  }
}
