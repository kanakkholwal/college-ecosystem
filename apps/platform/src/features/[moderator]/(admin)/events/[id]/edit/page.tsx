import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { getEventById } from "~/actions/common.events";
import { EventForm } from "../../event-form";
import { eventToFormValues } from "../../event-form-schema";
import { useServerData } from "~/lib/query";
export default function EditEventPage({ params }: { params: { id: string } }) {
  const event = useServerData(["edit/page/EditEventPage", params], () =>
    getEventById(params.id)
  );
  if (!event) throw notFound();

  return (
    <div className="@container flex flex-col gap-8">
      <div>
        <ButtonLink
          href={`/admin/events/${event.id}`}
          variant="ghost"
          size="sm"
          className="-ml-3"
        >
          <ArrowLeft aria-hidden="true" />
          Back to event
        </ButtonLink>
      </div>
      <HeaderBar
        Icon={Pencil}
        titleNode="Edit event"
        descriptionNode={`Changes to "${event.title}" go live on the public calendar when you save.`}
      />
      <EventForm
        mode="edit"
        eventId={event.id}
        defaultValues={eventToFormValues(event)}
      />
    </div>
  );
}
