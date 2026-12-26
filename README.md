# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Project File Structure and Responsibilities

```text
my-app/
├── README.md
└── src/
    ├── app/
    │   └── Floor.tsx
    ├── components/
    │   ├── DatePickerField.tsx
    │   ├── RoomBookingForm.tsx
    │   ├── RoomDetailsModal.tsx
    │   └── TimePickerField.tsx
    ├── CSS/
    │   ├── floorStyles.js
    │   └── roomBookingForm.js
    ├── services/
    │   └── roomApi.ts
    ├── types/
    │   └── room.ts
    └── utils/
        └── floor.ts
```

`src/app/Floor.tsx` is the Expo Router entry point for the floor screen. It owns the selected floor, availability date and time, fetched room list, and interactions between the floor layout and its dialogs. The floor layout styles remain in `src/CSS/floorStyles.js`.

- Edit `src/app/Floor.tsx` to change the floor layout, floor selection, availability controls, or screen-level interactions.
- Edit `src/utils/floor.ts` to change room status and booking-slot lookup logic, or shared date, time, and currency formatting.
- Edit `src/components/RoomBookingForm.tsx` to change booking fields and client-side booking validation. Its date and time controls are `src/components/DatePickerField.tsx` and `src/components/TimePickerField.tsx`.
- Edit `src/components/RoomDetailsModal.tsx` to change room maintenance or booking details shown in the room information dialog.
- Edit `src/services/roomApi.ts` to change the room and booking API requests. It currently calls `GET /api/rooms` and `POST /api/bookings` on the local backend.
- Edit `src/types/room.ts` to change the shared room, booking, and booking form payload types.
- Edit `src/CSS/floorStyles.js` for floor screen styles. Booking form and date picker styles are colocated with their respective components or in `src/CSS/roomBookingForm.js`.

`Floor.tsx` calls `roomApi` to load room data and submit bookings, and uses the floor helpers to determine availability and format values. It passes the selected room's bookings to `RoomBookingForm` and room/booking details to `RoomDetailsModal`. Both components report user actions back through callbacks, keeping the route responsible for coordinating screen state.
