import json
import urllib.request
import urllib.error

base = "http://127.0.0.1:35080/api/v1"

def call(method, path, token=None, data=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + "/" + path, headers=headers, method=method,
        data=None if data is None else json.dumps(data, ensure_ascii=False).encode("utf-8"))
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    if status != expected:
        raise AssertionError(f"{method} {path}: expected {expected}, got {status} {raw.decode(errors='replace')[:1400]}")
    return json.loads(raw) if raw and expected < 400 else None

def login(role):
    data = call("POST", "auth/login", data={"email":role+"@pianobeauty.local","password":"123"})
    return data.get("accessToken") or data["token"]

def order(id, token):
    return next(x for x in call("GET", "dispatch-orders", token) if x["dispatchOrderId"]==id)

def patch(id, token, **fields):
    current=order(id, token)
    return call("PUT", f"dispatch-orders/{id}", token, {"revision":current["revision"],**fields})

if __name__ == "__main__":
    owner, tech, sale = (login(r) for r in ("manager","technician","sale"))
    issues=call("GET","business-inventory/spare-part-issues",owner)
    assert {x["repairOrderId"] for x in issues}=={1,2}
    for repair_id, spare_id in ((1,1),(2,2)):
        line={"repairPartId":spare_id,"sparePartLotId":11,"quantity":2}
        if not call("GET",f"business-inventory/repair-materials?repairOrderId={repair_id}",owner):
            call("POST",f"business-inventory/repairs/{repair_id}/issue-materials",tech,{"picks":[line]})
        call("POST",f"business-inventory/repairs/{repair_id}/issue-materials",tech,{"picks":[line]},409)
        report=call("GET",f"business-inventory/repair-materials?repairOrderId={repair_id}",owner)
        assert report[0]["quantity"]==2 and report[0]["sparePartLotId"]==11
        call("PUT",f"repair-orders/{repair_id}",tech,{"status":"IN_PROGRESS","technicianId":4})
        call("POST",f"business-inventory/repair-materials/{report[0]['repairMaterialAllocationId']}/usage",tech,{"usedQuantity":1})
        print(f"Workshop {repair_id}: issued two, retry rejected, one used and one returned", flush=True)
    patch(1,sale,onSiteRepair=json.dumps({"status":"Assigned","staffId":4,"instrumentIds":[173],"issueDescription":"Kiểm thử onsite"}))
    issue_input={"status":"MaterialsIssued","issuedParts":[{"sparePartId":11,"quantity":3}]}
    patch(1,tech,onSiteRepair=json.dumps(issue_input),issueOnSiteParts=True)
    issue_value=json.loads(order(1,tech)["onSiteRepair"])
    assert issue_value["issuedParts"][0]["quantity"]==3 and issue_value["sparePartIssueId"]
    report={"status":"Approved","repairResult":"Repaired","parts":[{"sparePartId":11,"usedQuantity":1}]}
    patch(1,tech,onSiteRepair=json.dumps(report))
    patch(1,tech,onSiteRepair=json.dumps({**report, "sparePartsReturned":True,"returnLocationId":issue_value["issuedParts"][0]["allocations"][0]["locationId"]}))
    onsite=call("GET","business-inventory/on-site-repair-materials",owner)
    assert onsite[0]["items"][0]["usedQuantity"]==1 and onsite[0]["items"][0]["returnedQuantity"]==2
    print("On-site: issued three, reported one used, returned two", flush=True)
    warranty=order(2,sale)
    req={"revision":warranty["revision"],"instrumentId":174,"technicianId":4,"issueDescription":"Kiểm thử bảo hành"}
    call("POST","dispatch-orders/2/warranty",sale,req)
    updated=order(2,sale)
    ticket=updated["warrantyRequests"][0]
    call("POST","dispatch-orders/2/warranty",sale,{**req,"revision":updated["revision"]},409)
    path=f"dispatch-orders/2/warranty/{ticket['id']}/report"
    call("POST",path,tech,{"revision":updated["revision"],"result":"Repaired","parts":[{"sparePartId":11,"quantity":2}]})
    completed=order(2,tech)
    call("POST",path,tech,{"revision":completed["revision"],"result":"Repaired","parts":[{"sparePartId":11,"quantity":2}]},409)
    assert completed["outboundStatus"]=="Completed"
    assert completed["warrantyRequests"][0]["status"]=="Completed" and completed["warrantyRequests"][0]["parts"][0]["quantity"]==2
    assert len(call("GET","business-inventory/spare-part-issues",owner))==3
    print("Warranty: ticket created, duplicate rejected, two parts consumed once, order stays Completed", flush=True)
