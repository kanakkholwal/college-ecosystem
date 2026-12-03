import { ButtonLink, PreviousPageLink } from "@/components/utils/link";
import { Home } from "lucide-react";
import type { Metadata } from "~/lib/seo";
import { Image } from "@unpic/react";
import NotFoundImg from "@/assets/404.svg";

export const metadata: Metadata = {
  title: "Not Authorized",
  description: "You are not authorized to view this page.",
};

export default function NotAuthorized() {
  return (
    <>
      <div className="flex flex-col justify-center items-center text-center p-4 w-full h-full gap-4 max-h-screen py-24">
        <h2 className="text-5xl font-bold text-foreground">
          Stop right there!
        </h2>
        <p className="text-md text-muted-foreground mt-5 text-pretty">
          You are not authorized to view this page. Please sign in with an
          authorized account to access this page.
        </p>
        <Image
          className="w-full h-80 my-4"
          src={NotFoundImg}
          alt="403 Not Authorized"
          height={500}
          width={500}
        />
        <div className="flex mx-auto gap-4">
          <PreviousPageLink />
          <ButtonLink className="w-full max-w-sm mx-auto"
            roundness="full"
            variant="dark"
           
           
            href="/"
          >
            <Home />
            Go to Home
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
