/**
 * Google Apps Script Backend for Valet Parking System
 * Deployed as a Web App (API)
 * 
 * Instructions:
 * 1. Create a new Google Sheet.
 * 2. Go to Extensions > Apps Script.
 * 3. Copy-paste this code into Code.gs.
 * 4. Run 'setupSpreadsheet' once.
 * 5. Deploy as Web App (Execute as: Me, Who has access: Anyone).
 */

const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();

function doGet(e) {
  const action = e.parameter.action;
  
  switch(action) {
    case 'getVehicles':
      return jsonResponse(getData('vehicles'));
    case 'getStaff':
      return jsonResponse(getData('staff'));
    case 'getDrivers':
      return jsonResponse(getData('drivers'));
    case 'getSchedules':
      return jsonResponse(getData('schedules'));
    case 'getConfig':
      return jsonResponse(getData('config')[0]);
    default:
      return jsonResponse({error: 'Invalid action'});
  }
}

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const action = data.action;
  
  switch(action) {
    case 'addVehicle':
      return jsonResponse(addData('vehicles', data.payload));
    case 'updateVehicle':
      return jsonResponse(updateData('vehicles', data.id, data.payload));
    case 'updateConfig':
      return jsonResponse(updateData('config', 'general', data.payload));
    case 'addDriver':
      return jsonResponse(addData('drivers', data.payload));
    case 'updateDriver':
      return jsonResponse(updateData('drivers', data.id, data.payload));
    case 'addSchedule':
      return jsonResponse(addData('schedules', data.payload));
    default:
      return jsonResponse({error: 'Invalid action'});
  }
}

// --- CORE FUNCTIONS ---

function getData(sheetName) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const results = [];
  
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    headers.forEach((header, index) => {
      let val = values[i][index];
      // Auto-parse JSON strings
      if (typeof val === 'string' && (val.startsWith('{') || val.startsWith('['))) {
        try { val = JSON.parse(val); } catch(e) {}
      }
      obj[header] = val;
    });
    results.push(obj);
  }
  return results;
}

function addData(sheetName, payload) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const id = Utilities.getUuid();
  payload.id = id;
  
  const row = headers.map(h => {
    const val = payload[h];
    return (typeof val === 'object') ? JSON.stringify(val) : val;
  });
  
  sheet.appendRow(row);
  return {success: true, id: id};
}

function updateData(sheetName, id, payload) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idIndex = headers.indexOf('id');
  
  for (let i = 1; i < values.length; i++) {
    if (values[i][idIndex] === id) {
      headers.forEach((header, index) => {
        if (payload[header] !== undefined) {
          let val = payload[header];
          sheet.getRange(i + 1, index + 1).setValue((typeof val === 'object') ? JSON.stringify(val) : val);
        }
      });
      return {success: true};
    }
  }
  return {error: 'Not found'};
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// --- SETUP ---

function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  const sheets = {
    'vehicles': ['id', 'ownerName', 'plateNumber', 'brand', 'slot', 'checkInTime', 'checkOutTime', 'status', 'staffId', 'staffName'],
    'staff': ['uid', 'name', 'role', 'email'],
    'drivers': ['id', 'name', 'phone', 'status'],
    'schedules': ['id', 'date', 'shift', 'staffIds', 'driverIds', 'note'],
    'config': ['id', 'totalSlots']
  };
  
  for (const name in sheets) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    } else {
      sheet.clear();
    }
    sheet.getRange(1, 1, 1, sheets[name].length).setValues([sheets[name]]);
  }
  
  // Default config
  ss.getSheetByName('config').appendRow(['general', 3]);
  
  Logger.log('Spreadsheet setup complete!');
}
