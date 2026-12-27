import { createContext } from 'react'

// A kept-alive workspace can hide its dialogs without ending its session.
export default createContext(true)
