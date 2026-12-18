namespace PianoBeauty.Domain;

public static class SparePartPurchaseCosting
{
    // Allocate in cents and retain the remainder, so the receipt always
    // accounts for exactly the shipping amount paid by the buyer.
    public static decimal[] AllocateShipping(decimal shipping, int distinctParts)
    {
        if (shipping < 0 || distinctParts < 1)
        {
            throw new ArgumentException("Phí ship hoặc số loại linh kiện không hợp lệ.");
        }

        var share = decimal.Truncate(shipping / distinctParts * 100) / 100;
        var allocations = Enumerable.Repeat(share, distinctParts).ToArray();
        allocations[^1] = shipping - share * (distinctParts - 1);
        return allocations;
    }

    public static decimal Average(
        int stock,
        decimal stockValue,
        int received,
        decimal goods,
        decimal shipping)
    {
        if (stock < 0 || stockValue < 0 || received <= 0 || goods < 0 || shipping < 0)
        {
            throw new ArgumentException("Số lượng hoặc giá trị nhập kho không hợp lệ.");
        }

        return Math.Round((stockValue + goods + shipping) / checked(stock + received), 2, MidpointRounding.AwayFromZero);
    }
}
