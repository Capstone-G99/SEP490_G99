namespace PianoBeauty.Domain;

public static class BusinessAccounting
{
    public static bool IsSalesChannel(string value)
    {
        return value is "Wholesale" or "Retail";
    }
    public static decimal? Margin(decimal profit, decimal revenue)
    {
        return revenue == 0 ? null : Math.Round(profit / revenue * 100, 2);
    }
    public static string PaymentStatus(decimal amountDue, decimal paid)
    {
        return paid >= amountDue ? "Paid" : "Unpaid";
    }
}
