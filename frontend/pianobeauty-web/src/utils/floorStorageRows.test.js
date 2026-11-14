import test from 'node:test';
import assert from 'node:assert/strict';
import { getFloorRowQuantity, layoutFloorRacks } from './floorStorageRows.js';

test('open rows sum actual quantities across their locations, rather than occupied-location counts',()=>{
  const row={locationIds:[1,2,3]};
  const locations=[{locationId:1},{locationId:2},{locationId:3,isActive:false},{locationId:4}];
  assert.equal(getFloorRowQuantity(row,locations,{1:12,2:5,3:100,4:90}),17);
  assert.equal(getFloorRowQuantity(row,locations,{}),0);
  assert.equal(getFloorRowQuantity(row,locations,{1:-2,2:3}),3);
});

test('existing racks are sorted numerically and rendered once with occupancy by location ID',()=>{
  const row={x:20,y:30,width:120,height:240,count:3,locationIds:[3,2,1,4]};
  const racks=layoutFloorRacks(row,[{locationId:3,rack:'10'},{locationId:2,rack:'2'},{locationId:1,rack:'1'},{locationId:4,rack:'3',isActive:false}],{2:1});
  assert.deepEqual(racks.map(r=>[r.id,r.label,r.occupied]),[[1,'Kệ 1',false],[2,'Kệ 2',true],[3,'Kệ 10',false]]);
  assert.ok(racks[0].y<racks[1].y && racks[1].y<racks[2].y);
});

test('rack rectangles stretch across the row width or height and remain within the footprint',()=>{
  for(const [width,height] of [[120,160],[80,300],[300,80],[160,40],[40,40]]) {
    const row={x:20,y:30,width,height,count:4,locationIds:[]};
    const racks=layoutFloorRacks(row,[]);
    assert.equal(racks.length,4);
    for(const rack of racks) {
      assert.ok(rack.width>0 && rack.height>0);
      assert.ok(rack.x>=row.x && rack.y>=row.y);
      assert.ok(rack.x+rack.width<=row.x+width && rack.y+rack.height<=row.y+height);
    }
    assert.equal(new Set(racks.map(r=>width>=height?r.y:r.x)).size,1);
  }
});

test('new rack previews follow the entered count and resizing scales rectangles',()=>{
  const row={x:0,y:0,width:120,height:160,count:4,locationIds:[]};
  const before=layoutFloorRacks(row,[]),after=layoutFloorRacks({...row,width:240,height:320},[]);
  assert.ok(after[0].width>before[0].width);
  assert.ok(after[0].height>before[0].height);
  assert.deepEqual(before.map(r=>r.label),['Kệ 1','Kệ 2','Kệ 3','Kệ 4']);
  assert.equal(layoutFloorRacks({...row,locationIds:[999]},[]).length,0);
});

test('editing a bound rack count previews extra racks or drops the newest ones',()=>{
  const row={x:0,y:0,width:120,height:160,locationIds:[3,1,2]};
  const locations=[{locationId:3,rack:'1'},{locationId:1,rack:'3'},{locationId:2,rack:'2'}];
  assert.deepEqual(layoutFloorRacks({...row,count:2},locations).map(r=>r.id),[2,1]);
  assert.deepEqual(layoutFloorRacks({...row,count:4},locations).map(r=>r.id),[3,2,1,'rack-preview-0']);
});
