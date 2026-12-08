import { StyleSheet } from "react-native"
import { palette } from "./theme/palette"

export const bluePrimaryColor = palette.brandBeige
export const blueSecondColor = palette.brandOrange
export const blue = StyleSheet.create({
    navigation_menu_container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center"
    },
    navigation_menu_button: {
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 6,
        borderColor: palette.brandBeige,
        backgroundColor: palette.brandBeige,
        justifyContent: "center",
        alignItems: "center"
    },
    tabBarStyle: {
        height: 70,
        position: "absolute",
        left: 1,
        right: 1,
        backgroundColor: palette.brandBeige
    }
})

export const redPrimaryColor = palette.brandLightOrange
export const redSecondColor = palette.brandOrange
export const red = StyleSheet.create({
    navigation_menu_container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center"
    },
    navigation_menu_button: {
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 6,
        borderColor: palette.brandLightOrange,
        backgroundColor: palette.brandLightOrange,
        justifyContent: "center",
        alignItems: "center"
    },
    tabBarStyle: {
        height: 70,
        position: "absolute",
        left: 1,
        right: 1,
        backgroundColor: palette.brandLightOrange
    }
})
