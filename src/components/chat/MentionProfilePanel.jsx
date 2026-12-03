import { useState } from 'react';
import { BadgeInfo, Mail, MessageCircle, UserPlus, UserX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useChatActions, useChatState } from '../../chat/ChatContext.jsx';
import { cn } from '../../utils/misc.js';
import { Panel, PanelSection } from '../layout/Panel.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/States.jsx';

const ROLE = { owner: 'Group owner', admin: 'Group admin' };

/**
 * Opened by clicking an @mention in a message.
 * - me: my own photo and name, nothing more
 * - person: their details (as the server shares them) and a way to message them
 * - unknown: the name matches nobody in this chat any more
 */
export function MentionProfilePanel({ target, me, onClose }) {
  const { person, unknown } = target;
  if (!person) return <UnknownMention name={unknown} onClose={onClose} />;
  if (person.id === me) return <MyMention person={person} onClose={onClose} />;
  return <PersonMention person={person} onClose={onClose} />;
}

function MyMention({ person, onClose }) {
  return (
    <Panel title="You" onClose={onClose} closeIcon="close">
      <PanelSection className="flex flex-col items-center gap-2 py-8 text-center">
        <Avatar user={person} size="xl" />
        <h3 className="mt-2 text-xl font-semibold break-words text-ink">{person.name}</h3>
        <p className="text-sm text-ink-muted">This message mentions you</p>
      </PanelSection>
    </Panel>
  );
}

function PersonMention({ person, onClose }) {
  const { openConversation, addContact } = useChatActions();
  const { contacts } = useChatState();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isContact = contacts.some((c) => c.id === person.id);
  const work = [person.employeeId, person.department].filter(Boolean).join(' · ');

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const message = () =>
    run(async () => {
      const conversation = await openConversation(person.id);
      onClose();
      navigate(`/c/${conversation.id}`);
    });

  return (
    <Panel title="Contact info" onClose={onClose} closeIcon="close">
      <PanelSection className="flex flex-col items-center gap-2 py-6 text-center">
        <Avatar user={person} size="xl" />
        <h3 className="mt-2 text-xl font-semibold break-words text-ink">{person.name}</h3>
        {work && <p className="text-sm text-ink-muted">({work})</p>}
        <p className="text-sm text-ink-muted">
          {person.isOnline ? <span className="text-success">Online</span> : null}
          {person.isOnline && ROLE[person.role] ? ' · ' : null}
          {ROLE[person.role] ?? null}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {isContact ? (
            <Button icon={MessageCircle} onClick={message} loading={busy}>
              Message
            </Button>
          ) : (
            <Button icon={UserPlus} variant="secondary" onClick={() => run(() => addContact(person.id))} loading={busy}>
              Add to contacts
            </Button>
          )}
        </div>
        {!isContact && <p className="mt-1 text-xs text-ink-faint">Add {person.name.split(' ')[0]} to your contacts to send a message.</p>}
      </PanelSection>

      <PanelSection title="About">
        <p className={cn('text-sm break-words whitespace-pre-wrap', person.about ? 'text-ink' : 'text-ink-faint italic')}>
          {person.about || 'No about yet'}
        </p>
      </PanelSection>

      {/* Only shown when they saved me as a contact (the server decides). */}
      {person.email && (
        <PanelSection>
          <p className="flex items-center gap-2 text-sm break-all text-ink-muted">
            <Mail className="size-4 shrink-0" aria-hidden /> {person.email}
          </p>
        </PanelSection>
      )}

      {error && <ErrorState message={error} onDismiss={() => setError('')} compact className="m-3" />}
    </Panel>
  );
}

function UnknownMention({ name, onClose }) {
  return (
    <Panel title="Mention" onClose={onClose} closeIcon="close">
      <PanelSection className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
          <UserX className="size-7" aria-hidden />
        </span>
        <h3 className="text-lg font-semibold break-words text-ink">@{name}</h3>
        <p className="flex max-w-xs items-start gap-1.5 text-sm text-ink-muted">
          <BadgeInfo className="mt-0.5 size-4 shrink-0" aria-hidden />
          This person isn't in this chat now. They may have left the group, or the name was typed by hand.
        </p>
      </PanelSection>
    </Panel>
  );
}
