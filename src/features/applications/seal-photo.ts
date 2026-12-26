import { toast } from "sonner";
import { uploadSeal, type SealReading } from "@/lib/api";

/**
 * Uploads a seal photo and fills in the number read from it. A different number that is already there is only
 * replaced when the user agrees, because it may have been typed from the seal itself.
 */
export async function takeSealPhoto(file: File, crop: File, current: string, setNumber: (n: string) => void, setPhoto: (url: string) => void): Promise<SealReading | null> {
  try {
    const seal = await uploadSeal(file, crop);
    setPhoto(seal.url);
    const same = (a: string, b: string) => a.replace(/\s/g, "").toUpperCase() === b.replace(/\s/g, "").toUpperCase();
    if (!seal.number) {
      toast.warning("The photo is saved, but its number could not be read. Type the number, or try a closer photo.", { duration: 8000 });
    } else if (current.trim() && !same(current, seal.number)) {
      toast.warning(`The photo shows ${seal.number}, but the sheet has ${current}.`, {
        duration: 15000,
        action: { label: `Use ${seal.number}`, onClick: () => setNumber(seal.number) },
      });
    } else {
      setNumber(seal.number);
      if (seal.sure) toast.success(`Seal number ${seal.number} read from the photo.`);
      else toast.warning(`Read as ${seal.number}, but the photo is not clear. Please check it.`, { duration: 10000 });
    }
    return seal;
  } catch (e: any) {
    toast.error(e.message ?? "The photo could not be uploaded");
    return null;
  }
}
