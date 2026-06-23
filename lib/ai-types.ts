/**
 * AI sohbet ve onay akışında istemci ile sunucu arasında paylaşılan tipler.
 * Tek kaynak: hem route handler'lar hem AiChat client component buradan okur.
 */

/** Onay kartında gösterilecek, insan-okunur etkinlik özeti. */
export interface EventDisplay {
  title?: string;
  start?: string;
  end?: string;
  location?: string;
}

/** Takvimi değiştiren, kullanıcı onayı bekleyen işlem. */
export type PendingAction =
  | {
      type: 'create_event';
      args: {
        title: string;
        start: string;
        end: string;
        description?: string;
        location?: string;
      };
      display?: EventDisplay;
    }
  | {
      type: 'update_event';
      args: {
        eventId: string;
        title?: string;
        start?: string;
        end?: string;
        description?: string;
        location?: string;
      };
      display?: EventDisplay;
    }
  | { type: 'delete_event'; args: { eventId: string }; display?: EventDisplay };

/** UI'dan gönderilen sade sohbet geçmişi öğesi. */
export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequestBody {
  message: string;
  history: ChatHistoryItem[];
}

export interface ChatResponseBody {
  message: string;
  pendingActions: PendingAction[];
}

export interface ConfirmRequestBody {
  action: PendingAction;
}

export interface ConfirmResponseBody {
  ok: boolean;
  message: string;
}
