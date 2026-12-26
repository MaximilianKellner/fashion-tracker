import { deleteWish, restoreWish } from "@/app/actions";
import { getTrashedWishes } from "@/lib/data";
import { euro, label } from "@/lib/labels";
import { ConfirmButton } from "@/components/confirm-button";
import { Picture } from "@/components/placeholder";
import { wishLook } from "@/lib/look";
import { daysInTrash, TRASH_DAYS } from "@lib/trash.mjs";

export const metadata = { title: "Papierkorb" };

export default async function TrashPage() {
  const wishes = await getTrashedWishes();

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Papierkorb</h1>
      <p className="mt-1 text-sm text-muted">
        Gelöschte Wünsche liegen {TRASH_DAYS} Tage hier und werden danach beim nächsten Build endgültig gelöscht.
      </p>

      {wishes.length === 0 ? (
        <p className="py-16 text-center text-muted">Der Papierkorb ist leer.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {wishes.map((w) => {
            const left = Math.max(0, TRASH_DAYS - (daysInTrash(w.data.trashed_at) ?? 0));
            return (
              <li key={w.id} className="flex flex-wrap items-center gap-3 rounded-xl sm:flex-nowrap border border-line bg-surface p-3">
                <Picture
                  thumb="s"
                  src={w.photoUrls[0]}
                  look={wishLook(w)}
                  alt={w.data.name}
                  className="aspect-[3/4] w-14 shrink-0 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{w.data.name}</div>
                  <div className="text-sm text-muted">
                    {[label(w.data.category), euro(w.data.price), `noch ${left} ${left === 1 ? "Tag" : "Tage"}`]
                      .filter((x) => x && x !== "–")
                      .join(" · ")}
                  </div>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 text-sm sm:flex sm:w-auto sm:shrink-0">
                  <ConfirmButton action={restoreWish.bind(null, w.id)} className="btn-ghost px-2">
                    Wiederherstellen
                  </ConfirmButton>
                  <ConfirmButton
                    action={deleteWish.bind(null, w.id)}
                    confirm={`"${w.data.name}" endgültig löschen?`}
                    className="btn-ghost px-2 text-danger"
                  >
                    Endgültig löschen
                  </ConfirmButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
