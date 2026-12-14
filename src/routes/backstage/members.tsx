// Backstage → Members: who's in the band, in the order the home page shows them, each with a
// photo. A replaced or removed member's photo goes to the trash on the Photos tab.
import { createFileRoute, Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';

import { BackstagePage, Field, noindex, PANEL, useSave } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { PhotoPicker, uploadPhotos } from '@/components/PhotoPicker';
import { Placeholder } from '@/components/Placeholder';
import { Button } from '@/components/ui/button';
import { photoSrc } from '@/lib/photos';
import type { Member } from '@/server/photos';
import { membersFn, saveMemberFn, type MemberChange } from '@/server/photos.functions';

export const Route = createFileRoute('/backstage/members')({
  loader: () => membersFn(),
  head: () => noindex,
  component: Members,
});

type Save = ReturnType<typeof useSave>;

function Members() {
  const members = Route.useLoaderData();
  const saver = useSave();

  return (
    <BackstagePage tab="members">
      <p className="mb-4">
        The band as the home page shows it, first one first. Old photos go to the trash on the{' '}
        <Link to="/backstage/photos" className="underline">
          Photos
        </Link>{' '}
        tab.
      </p>
      <div className="mb-4 grid gap-1">
        <ErrorLine text={saver.error} alert />
      </div>
      <ol className="grid gap-4">
        {members.map((member, i) => (
          <MemberCard key={member.id} member={member} index={i} last={i === members.length - 1} saver={saver} />
        ))}
      </ol>
      <AddMember saver={saver} />
    </BackstagePage>
  );
}

function MemberCard({ member, index, last, saver }: { member: Member; index: number; last: boolean; saver: Save }) {
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState(member.role);
  const changed = name.trim() !== member.name || role.trim() !== member.role;
  const { busy, save } = saver;
  const send = (data: MemberChange) => save(() => saveMemberFn({ data }));

  return (
    <li className={cn(PANEL, 'grid grid-cols-[6rem_1fr] gap-3 sm:grid-cols-[9rem_1fr]')}>
      {member.photo ? (
        <img
          src={photoSrc(member.photo, 400)}
          alt=""
          width={400}
          height={400}
          className="aspect-square w-full bg-muted object-cover"
        />
      ) : (
        <Placeholder label="No photo" className="aspect-square rounded-none p-1" />
      )}
      <form
        className="grid content-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void send({ id: member.id, name, role });
        }}
      >
        <Field label="Name" value={name} required maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Field
          label="Plays"
          value={role}
          maxLength={60}
          placeholder="e.g. Guitar"
          onChange={(e) => setRole(e.target.value)}
        />
        {changed && (
          <Button type="submit" size="lg" disabled={busy || !name.trim()} className="justify-self-start">
            Save
          </Button>
        )}
      </form>
      <div className="col-span-2 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move ${member.name} up`}
          disabled={busy || index === 0}
          onClick={() => send({ id: member.id, move: -1 })}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move ${member.name} down`}
          disabled={busy || last}
          onClick={() => send({ id: member.id, move: 1 })}
        >
          <ArrowDown />
        </Button>
        <PhotoPicker disabled={busy} onPick={(files) => save(() => uploadPhotos(files.slice(0, 1), member.id))}>
          {member.photo ? 'New photo' : 'Add photo'}
        </PhotoPicker>
        <Button
          variant="outline"
          size="lg"
          disabled={busy}
          className="ml-auto"
          onClick={() => {
            if (window.confirm(`Take ${member.name} off the site?`)) void send({ id: member.id, remove: true });
          }}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

function AddMember({ saver }: { saver: Save }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  return (
    <form
      className={cn(PANEL, 'mt-8 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end')}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await saver.save(() => saveMemberFn({ data: { name, role } }))) {
          setName('');
          setRole('');
        }
      }}
    >
      <h2 className="text-sm font-semibold tracking-wide uppercase sm:col-span-3">Add a member</h2>
      <Field label="Name" value={name} required maxLength={60} onChange={(e) => setName(e.target.value)} />
      <Field
        label="Plays"
        value={role}
        maxLength={60}
        placeholder="e.g. Keys"
        onChange={(e) => setRole(e.target.value)}
      />
      <Button type="submit" size="lg" disabled={saver.busy || !name.trim()} className="justify-self-start">
        Add
      </Button>
    </form>
  );
}
